import { z } from "zod";
import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { assertPermission } from "@/lib/rbac";
import { getCaseForUser } from "@/lib/case-service";
import { recordAudit } from "@/lib/audit";

const schema = z.object({
  channel: z.enum(["FIELD", "DIGITAL"]),
  reason: z.string().min(5).max(500),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    assertPermission(user, "risk.override");
    const { id } = await params;
    const record = await getCaseForUser(id, user);
    const body = await parseBody(request, schema);
    const meta = await requestMeta();

    await db.$transaction(async (tx) => {
      await tx.overdueCase.update({
        where: { id },
        data: {
          channel: body.channel,
          channelReason: `Manager override: ${body.reason}`,
          channelOverridden: true,
          version: { increment: 1 },
        },
      });
      await recordAudit(
        {
          actor: user,
          action: "CHANNEL_OVERRIDDEN",
          entityType: "OverdueCase",
          entityId: id,
          caseId: id,
          prev: { channel: record.channel, reason: record.channelReason },
          next: { channel: body.channel, reason: body.reason },
          source: "WEB_APP",
          ip: meta.ip,
        },
        tx
      );
    });

    return ok({ channel: body.channel });
  } catch (error) {
    return fail(error);
  }
}
