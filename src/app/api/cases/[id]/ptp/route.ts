import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { createPtp } from "@/lib/case-service";

const schema = z.object({
  amount: z.number().positive(),
  promisedDate: z.string().min(8),
  statement: z.string().min(2).max(2000),
  source: z.string().optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const date = new Date(body.promisedDate);
    if (Number.isNaN(date.getTime())) {
      return fail(new Error("Invalid promised date."));
    }
    const result = await createPtp(
      { caseId: id, amount: body.amount, promisedDate: date, statement: body.statement, source: body.source, ip: meta.ip },
      user
    );
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
