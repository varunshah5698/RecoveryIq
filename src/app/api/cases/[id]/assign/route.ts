import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { assignCase } from "@/lib/case-service";

const schema = z.object({
  agentId: z.string().min(1),
  reason: z.string().max(500).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const result = await assignCase({ caseId: id, agentId: body.agentId, reason: body.reason, ip: meta.ip }, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
