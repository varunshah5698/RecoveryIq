import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, ok } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const record = await db.notification.findUnique({ where: { id } });
    if (!record || record.userId !== user.id) throw new NotFoundError("Notification not found.");
    await db.notification.update({ where: { id }, data: { read: true } });
    return ok({ read: true });
  } catch (error) {
    return fail(error);
  }
}
