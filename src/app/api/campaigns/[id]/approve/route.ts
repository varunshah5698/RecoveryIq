import { assertSameOrigin, fail, getApiUser, ok } from "@/lib/api";
import { approveCampaign } from "@/lib/digital-service";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const campaign = await approveCampaign(id, user);
    return ok({ status: campaign.status });
  } catch (error) {
    return fail(error);
  }
}
