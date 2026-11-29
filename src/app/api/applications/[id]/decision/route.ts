import { z } from "zod";
import { assertSameOrigin, fail, ok, parseBody, requireApiPermission } from "@/lib/api";
import { decideLoanApplication } from "@/lib/loan-service";

const schema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  sanctionedAmount: z.number().positive().optional(),
  interestRate: z.number().min(0).max(36).optional(),
  tenureMonths: z.number().int().min(3).max(36).optional(),
  note: z.string().trim().max(400).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await requireApiPermission("applications.decide");
    const { id } = await params;
    const body = await parseBody(request, schema);
    const application = await decideLoanApplication({ applicationId: id, ...body }, user);
    return ok({
      id: application.id,
      status: application.status,
      sanctionedAmount: application.sanctionedAmount,
      emiAmount: application.emiAmount,
    });
  } catch (error) {
    return fail(error);
  }
}
