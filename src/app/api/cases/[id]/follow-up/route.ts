import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { scheduleFollowUp } from "@/lib/case-service";

const schema = z.object({ dueAt: z.string().min(8), note: z.string().min(2).max(1000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const date = new Date(body.dueAt);
    if (Number.isNaN(date.getTime())) return fail(new Error("Invalid follow-up date."));
    const result = await scheduleFollowUp({ caseId: id, dueAt: date, note: body.note, ip: meta.ip }, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
