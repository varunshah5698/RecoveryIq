import { assertSameOrigin, fail, getApiUser, ok } from "@/lib/api";
import { runAutomation } from "@/lib/tasks";

export async function POST() {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const result = await runAutomation(user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
