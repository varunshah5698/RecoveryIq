import type { Metadata } from "next";
import { getBorrowerPortalData } from "@/lib/borrower-portal";
import { razorpayKeyId } from "@/lib/razorpay";
import { BorrowerRepayments } from "@/components/borrower/borrower-repayments";
import { BorrowerProfileMissing } from "@/components/borrower/borrower-ui";

export const metadata: Metadata = { title: "Repayment schedule" };

export default async function BorrowerRepaymentsPage() {
  const data = await getBorrowerPortalData("/borrower/repayments");
  if (!data.borrower) return <BorrowerProfileMissing />;

  return <BorrowerRepayments data={data} razorpayKeyId={razorpayKeyId()} />;
}
