import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCaseForUser } from "@/lib/case-service";
import { CaseFile } from "@/components/case/case-file";

export const metadata: Metadata = {
  title: "Case file",
  robots: { index: false, follow: false },
};

export default async function CaseFilePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  const user = await requireUser(`/portfolio/${caseId}/file`);

  let record: Awaited<ReturnType<typeof getCaseForUser>>;
  try {
    record = await getCaseForUser(caseId, user);
  } catch {
    notFound();
  }

  return <CaseFile record={record} user={user} generatedAt={new Date()} />;
}
