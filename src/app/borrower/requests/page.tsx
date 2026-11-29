import type { Metadata } from "next";
import { getBorrowerPortalData } from "@/lib/borrower-portal";
import { razorpayKeyId } from "@/lib/razorpay";
import { BorrowerRequests } from "@/components/borrower/borrower-requests";
import { BorrowerProfileMissing } from "@/components/borrower/borrower-ui";

export const metadata: Metadata = { title: "Loan requests" };

export default async function BorrowerRequestsPage() {
  const data = await getBorrowerPortalData("/borrower/requests");
  if (!data.borrower) return <BorrowerProfileMissing />;

  return <BorrowerRequests data={data} razorpayKeyId={razorpayKeyId()} />;
}
