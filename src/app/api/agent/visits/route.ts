import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { recordAgentVisit } from "@/lib/agent-service";

const schema = z.object({
  caseId: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  accuracy: z.number().optional(),
  result: z.string(),
  notes: z.string().max(2000).optional(),
  idempotencyKey: z.string().min(8),
  clientCreatedAt: z.string().optional(),
  checkOutAt: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const body = await parseBody(request, schema);
    const result = await recordAgentVisit(body, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
