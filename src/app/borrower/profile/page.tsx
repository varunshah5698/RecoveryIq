import type { Metadata } from "next";
import { getBorrowerPortalData } from "@/lib/borrower-portal";
import { BorrowerProfile } from "@/components/borrower/borrower-profile";
import { BorrowerProfileMissing } from "@/components/borrower/borrower-ui";

export const metadata: Metadata = { title: "Profile & security" };

export default async function BorrowerProfilePage() {
  const data = await getBorrowerPortalData("/borrower/profile");
  if (!data.borrower) return <BorrowerProfileMissing />;

  return <BorrowerProfile data={data} />;
}
