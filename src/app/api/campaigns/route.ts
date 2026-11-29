import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { createCampaign } from "@/lib/digital-service";

const schema = z.object({
  name: z.string().min(3).max(120),
  channel: z.enum(["SMS", "WHATSAPP", "EMAIL"]),
  templateId: z.string().min(1),
  portfolioId: z.string().min(1),
  dpdMin: z.coerce.number().int().min(0).max(10000),
  dpdMax: z.coerce.number().int().min(0).max(10000),
  risk: z.array(z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"])).default([]),
  scheduledAt: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const body = await parseBody(request, schema);
    const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : undefined;
    const campaign = await createCampaign({ ...body, risk: body.risk ?? [], scheduledAt }, user);
    return ok({ id: campaign.id, status: campaign.status });
  } catch (error) {
    return fail(error);
  }
}
