import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, ok } from "@/lib/api";

export async function POST() {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    await db.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
    return ok({ read: true });
  } catch (error) {
    return fail(error);
  }
}
