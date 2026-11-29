import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { createTemplate } from "@/lib/digital-service";

const schema = z.object({
  name: z.string().min(3).max(120),
  channel: z.enum(["SMS", "WHATSAPP", "EMAIL"]),
  language: z.enum(["en-IN", "hi-IN", "mr-IN", "ta-IN", "te-IN", "bn-IN"]),
  body: z.string().min(10).max(2000),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const body = await parseBody(request, schema);
    const template = await createTemplate(body, user);
    return ok({ id: template.id });
  } catch (error) {
    return fail(error);
  }
}
