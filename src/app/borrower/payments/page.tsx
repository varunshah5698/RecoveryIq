import type { Metadata } from "next";
import { getBorrowerPortalData } from "@/lib/borrower-portal";
import { BorrowerPayments } from "@/components/borrower/borrower-payments";
import { BorrowerProfileMissing } from "@/components/borrower/borrower-ui";

export const metadata: Metadata = { title: "Payment history" };

export default async function BorrowerPaymentsPage() {
  const data = await getBorrowerPortalData("/borrower/payments");
  if (!data.borrower) return <BorrowerProfileMissing />;

  return <BorrowerPayments data={data} />;
}
