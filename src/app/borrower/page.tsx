import type { Metadata } from "next";
import { getBorrowerPortalData } from "@/lib/borrower-portal";
import { razorpayKeyId } from "@/lib/razorpay";
import { BorrowerOverview } from "@/components/borrower/borrower-overview";
import { BorrowerProfileMissing } from "@/components/borrower/borrower-ui";

export const metadata: Metadata = { title: "Borrower dashboard" };

export default async function BorrowerPage() {
  const data = await getBorrowerPortalData("/borrower");
  if (!data.borrower) return <BorrowerProfileMissing />;

  return <BorrowerOverview data={data} razorpayKeyId={razorpayKeyId()} />;
}
