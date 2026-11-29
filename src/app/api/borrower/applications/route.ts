import { z } from "zod";
import { assertSameOrigin, fail, ok, parseBody, requireApiPermission } from "@/lib/api";
import { createLoanApplication } from "@/lib/loan-service";

const schema = z.object({
  amount: z.number().min(5000, "Request at least ₹5,000.").max(500000, "Requests are capped at ₹5,00,000."),
  purpose: z.string().trim().min(10, "Describe what the funds are for.").max(240),
  tenureMonths: z.number().int().min(3, "Choose at least 3 months.").max(36, "Choose 36 months or less."),
  monthlyIncome: z.number().min(5000, "Enter a monthly income of at least ₹5,000.").max(5000000),
  employment: z.enum(["SALARIED", "SELF_EMPLOYED", "BUSINESS_OWNER", "STUDENT", "OTHER"]),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await requireApiPermission("borrower.apply");
    const body = await parseBody(request, schema);
    const application = await createLoanApplication(body, user);
    return ok({ id: application.id, reference: application.reference, status: application.status });
  } catch (error) {
    return fail(error);
  }
}
