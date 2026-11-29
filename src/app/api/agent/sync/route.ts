import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { syncAgentQueue } from "@/lib/agent-service";

const schema = z.object({
  items: z
    .array(
      z.discriminatedUnion("type", [
        z.object({
          type: z.literal("visit"),
          caseId: z.string(),
          lat: z.number(),
          lng: z.number(),
          accuracy: z.number().optional(),
          result: z.string(),
          notes: z.string().optional(),
          idempotencyKey: z.string(),
          clientCreatedAt: z.string().optional(),
          checkOutAt: z.string().optional(),
        }),
        z.object({
          type: z.literal("note"),
          caseId: z.string(),
          text: z.string().min(2),
          language: z.string(),
          caseVersion: z.number(),
          idempotencyKey: z.string(),
        }),
      ])
    )
    .min(1)
    .max(50),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const body = await parseBody(request, schema);
    const result = await syncAgentQueue(body.items, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
