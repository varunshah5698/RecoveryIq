import { assertSameOrigin, fail, getApiUser, ok } from "@/lib/api";
import { runCampaign } from "@/lib/digital-service";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const result = await runCampaign(id, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
