import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { changeCaseStatus } from "@/lib/case-service";

const schema = z.object({
  status: z.enum(["UNASSIGNED", "ASSIGNED", "IN_PROGRESS", "PTP_ACTIVE", "DISPUTED", "ESCALATED", "CLOSED"]),
  note: z.string().max(500).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const result = await changeCaseStatus({ caseId: id, status: body.status, note: body.note, ip: meta.ip }, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
