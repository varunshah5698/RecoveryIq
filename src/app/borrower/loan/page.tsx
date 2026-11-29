import type { Metadata } from "next";
import { getBorrowerPortalData } from "@/lib/borrower-portal";
import { razorpayKeyId } from "@/lib/razorpay";
import { BorrowerLoan } from "@/components/borrower/borrower-loan";
import { BorrowerProfileMissing } from "@/components/borrower/borrower-ui";

export const metadata: Metadata = { title: "Loan details" };

export default async function BorrowerLoanPage() {
  const data = await getBorrowerPortalData("/borrower/loan");
  if (!data.borrower) return <BorrowerProfileMissing />;

  return <BorrowerLoan data={data} razorpayKeyId={razorpayKeyId()} />;
}
