import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, MapPin, ScanEye } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { caseScope } from "@/lib/rbac";
import { DEMO_NOTICE, OPEN_CASE_STATUSES, type SentimentLabel } from "@/lib/constants";
import { PageHeader } from "@/components/app/page-header";
import { Pill } from "@/components/ui/badge";
import {
  SentimentWorkbench,
  type SentimentPoint,
  type SentimentWeek,
} from "@/components/sentiment/sentiment-workbench";
import { formatNumber, parseJson } from "@/lib/utils";

export const metadata: Metadata = { title: "Borrower sentiment" };

function startOfWeek(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  const day = (next.getDay() + 6) % 7;
  next.setDate(next.getDate() - day);
  return next;
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

export default async function SentimentPage() {
  const user = await requireUser("/sentiment");
  const scope = caseScope(user);

  const [records, cases] = await Promise.all([
    db.sentimentRecord.findMany({
      where: { case: scope },
      include: {
        borrower: { select: { name: true, city: true, state: true } },
        note: { select: { text: true, language: true } },
        case: { select: { caseCode: true } },
      },
      orderBy: { observedAt: "desc" },
      take: 600,
    }),
    db.overdueCase.findMany({
      where: { ...scope, status: { in: OPEN_CASE_STATUSES } },
      select: { id: true, caseCode: true, borrower: { select: { name: true } } },
      orderBy: { lastActivityAt: "desc" },
      take: 120,
    }),
  ]);

  const dayFormat = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });

  const currentWeek = startOfWeek(new Date());
  const weeks: SentimentWeek[] = Array.from({ length: 9 }, (_, index) => {
    const start = new Date(currentWeek);
    start.setDate(start.getDate() - (8 - index) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return {
      key: dayKey(start),
      label: `${dayFormat.format(start)}–${dayFormat.format(end)}`,
      short: dayFormat.format(start),
    };
  });

  const points: SentimentPoint[] = records.map((row) => ({
    id: row.id,
    caseId: row.caseId,
    caseCode: row.case?.caseCode ?? null,
    borrower: row.borrower.name,
    city: row.city,
    state: row.state,
    label: row.label as SentimentLabel,
    confidence: row.confidence,
    reasons: parseJson<string[]>(row.reasons, []),
    source: row.source,
    language: row.note?.language ?? "—",
    statement: row.note?.text ?? null,
    observedAt: row.observedAt.toISOString(),
    weekKey: dayKey(startOfWeek(row.observedAt)),
  }));

  const cityCount = new Set(records.map((row) => row.city)).size;
  const stateCount = new Set(records.map((row) => row.state)).size;

  return (
    <div>
      <PageHeader
        eyebrow="Borrower sentiment intelligence"
        title="Read the statements, then the sample."
        description="Statements from visits, calls and digital feedback are preserved verbatim and classified with a transparent rule-based method. Read the statements, then check the sample size before you act."
        meta={
          <>
            <Pill tone="lime">
              <ScanEye className="h-3 w-3" /> {formatNumber(records.length)} observations
            </Pill>
            <Pill tone="mist">
              <MapPin className="h-3 w-3" /> {cityCount} cities · {stateCount} states
            </Pill>
            <Pill tone="white">Rule-based · not a trained NLP model</Pill>
          </>
        }
        actions={
          <Link
            href="/portfolio?status=OPEN"
            className="inline-flex h-9 items-center rounded-full border border-ink bg-lime px-4 text-[12.5px] font-medium"
          >
            Open a case <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        }
      />

      <SentimentWorkbench
        points={points}
        weeks={weeks}
        cases={cases.map((row) => ({ id: row.id, caseCode: row.caseCode, borrower: row.borrower.name }))}
        notice={DEMO_NOTICE}
      />
    </div>
  );
}
