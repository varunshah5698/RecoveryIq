import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { validateImport } from "@/lib/import-service";

const schema = z.object({
  portfolioId: z.string().min(1),
  fileName: z.string().min(1).max(200),
  mapping: z.record(z.string()),
  rows: z.array(z.record(z.unknown())).min(1).max(2000),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const body = await parseBody(request, schema);
    const result = await validateImport(
      { portfolioId: body.portfolioId, fileName: body.fileName, mapping: body.mapping, rows: body.rows },
      user
    );
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
