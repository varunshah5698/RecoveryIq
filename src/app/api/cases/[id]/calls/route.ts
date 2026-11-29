import { z } from "zod";
import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { getCaseForUser } from "@/lib/case-service";
import { recordAudit } from "@/lib/audit";
import { PermissionError } from "@/lib/errors";

const schema = z.object({
  outcome: z.enum(["CONNECTED", "NO_ANSWER", "CALLBACK_REQUESTED", "WRONG_NUMBER", "REFUSED"]),
  durationSec: z.number().int().min(0).max(7200),
  notes: z.string().max(1000).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    if (!user.agentId) {
      throw new PermissionError("Only a field agent can log a call against a case.");
    }
    const { id } = await params;
    const record = await getCaseForUser(id, user);
    if (record.assignedAgentId !== user.agentId) {
      throw new PermissionError("This case is not assigned to you.");
    }
    const body = await parseBody(request, schema);
    const meta = await requestMeta();

    const call = await db.$transaction(async (tx) => {
      const created = await tx.callLog.create({
        data: {
          caseId: record.id,
          agentId: user.agentId!,
          outcome: body.outcome,
          durationSec: body.durationSec,
          notes: body.notes ?? null,
        },
      });
      await tx.overdueCase.update({
        where: { id: record.id },
        data: { lastActivityAt: new Date(), version: { increment: 1 } },
      });
      await recordAudit(
        {
          actor: user,
          action: "CALL_LOGGED",
          entityType: "CallLog",
          entityId: created.id,
          caseId: record.id,
          next: { outcome: body.outcome, durationSec: body.durationSec },
          source: "AGENT_MOBILE",
          ip: meta.ip,
        },
        tx
      );
      return created;
    });

    return ok({ call });
  } catch (error) {
    return fail(error);
  }
}
