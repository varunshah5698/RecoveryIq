import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { updatePtpStatus } from "@/lib/case-service";

const schema = z.object({
  action: z.enum(["fulfil", "cancel", "reschedule", "break"]),
  newDate: z.string().optional(),
  note: z.string().max(1000).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const newDate = body.newDate ? new Date(body.newDate) : undefined;
    const result = await updatePtpStatus(
      { ptpId: id, action: body.action, newDate, note: body.note, ip: meta.ip },
      user
    );
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
