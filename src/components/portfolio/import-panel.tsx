"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/ui/empty";
import { IMPORT_FIELDS, SAMPLE_CSV, autoMap } from "@/lib/import-fields";
import { formatDate, formatINR, formatNumber } from "@/lib/utils";

interface PortfolioOption {
  id: string;
  name: string;
  code: string;
  clientName: string;
}

interface JobRow {
  id: string;
  fileName: string;
  status: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorRows: number;
  createdAt: string;
  portfolioName: string;
}

interface ValidationResult {
  jobId: string;
  summary: {
    total: number;
    valid: number;
    newAccounts: number;
    updates: number;
    duplicates: number;
    errors: number;
  };
  preview: {
    rowNumber: number;
    account: string;
    borrower: string;
    city: string;
    outstanding: number;
    dpd: number;
    action: string;
  }[];
  errors: { rowNumber: number; field: string; message: string }[];
}

type Step = "upload" | "map" | "validated" | "done";

export function ImportPanel({
  portfolios,
  jobs,
  canImport,
}: {
  portfolios: PortfolioOption[];
  jobs: JobRow[];
  canImport: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("upload");
  const [portfolioId, setPortfolioId] = useState(portfolios[0]?.id ?? "");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [parsing, setParsing] = useState(false);
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [committed, setCommitted] = useState<{ created: number; updated: number; skipped: number; assigned: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!canImport) {
    return (
      <div className="rounded-[24px] border border-ink/15 bg-white">
        <EmptyState
          title="Import is restricted"
          body="Your role cannot run portfolio imports. Ask a Level-2 or Level-1 manager to import this batch."
          icon={<ShieldAlert className="h-5 w-5" />}
        />
      </div>
    );
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setParsing(true);
    setError(null);
    try {
      const XLSX = await import("xlsx");
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      if (!json.length) throw new Error("The first sheet has no data rows.");
      if (json.length > 2000) throw new Error("Import is limited to 2,000 rows per file.");
      const keys = Object.keys(json[0]);
      setRows(json);
      setHeaders(keys);
      setMapping(autoMap(keys));
      setFileName(file.name);
      setResult(null);
      setCommitted(null);
      setStep("map");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function validate() {
    const missing = IMPORT_FIELDS.filter((field) => field.required && !mapping[field.key]);
    if (missing.length) {
      toast.error("Mapping incomplete", `Map: ${missing.map((m) => m.label).join(", ")}`);
      return;
    }
    setValidating(true);
    setError(null);
    try {
      const response = await fetch("/api/imports/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfolioId, fileName, mapping, rows }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Validation failed.");
        return;
      }
      setResult(payload.data);
      setStep("validated");
      toast.success("File validated", `${payload.data.summary.valid} rows ready to commit.`);
    } catch {
      setError("Network error during validation.");
    } finally {
      setValidating(false);
    }
  }

  async function commit() {
    if (!result) return;
    setCommitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/imports/${result.jobId}/commit`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Commit failed.");
        return;
      }
      setCommitted(payload.data);
      setStep("done");
      toast.success("Import committed", `${payload.data.created} created · ${payload.data.updated} updated`);
      router.refresh();
    } catch {
      setError("Network error during commit.");
    } finally {
      setCommitting(false);
    }
  }

  function reset() {
    setStep("upload");
    setRows([]);
    setHeaders([]);
    setMapping({});
    setResult(null);
    setCommitted(null);
    setError(null);
    setFileName("");
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "recoveriq-import-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[24px] border border-ink/15 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold tracking-tight">Import overdue accounts</h2>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-muted">
              CSV or XLSX. Map columns, validate every row and preview the result before committing. Re-importing
              an existing account updates its case — it never creates a second one.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={downloadSample}>
            <Download className="h-3.5 w-3.5" /> Sample CSV
          </Button>
        </div>

        <div className="mt-4 flex items-center gap-2">
          {["Upload", "Map", "Validate", "Commit"].map((label, index) => {
            const activeIndex = step === "upload" ? 0 : step === "map" ? 1 : step === "validated" ? 2 : 3;
            return (
              <div key={label} className="flex flex-1 items-center gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${
                    index <= activeIndex ? "border-ink bg-lime text-ink" : "border-line-soft text-muted"
                  }`}
                >
                  {index < activeIndex ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span className={`text-[11px] ${index <= activeIndex ? "font-medium text-ink" : "text-muted"}`}>{label}</span>
                {index < 3 ? <span className="h-px flex-1 bg-line-soft" /> : null}
              </div>
            );
          })}
        </div>

        {error ? (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-coral/40 bg-[#FBEAE4] px-3.5 py-3 text-[12px] text-coral" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        ) : null}

        {step === "upload" ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_1.4fr]">
            <Field label="Target portfolio" required>
              <Select value={portfolioId} onChange={(e) => setPortfolioId(e.target.value)}>
                {portfolios.map((portfolio) => (
                  <option key={portfolio.id} value={portfolio.id}>
                    {portfolio.name} · {portfolio.code}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Portfolio file" hint="CSV, XLS, XLSX · up to 2,000 rows" required>
              <label className="flex h-[112px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-ink/30 bg-mist/40 text-center transition-colors hover:border-ink hover:bg-mist">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="sr-only"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
                {parsing ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Upload className="h-5 w-5" />
                    <span className="mt-1.5 text-[12px] font-medium">Choose a file</span>
                    <span className="text-[10.5px] text-muted">or drop it into this panel</span>
                  </>
                )}
              </label>
            </Field>
          </div>
        ) : null}

        {step === "map" ? (
          <div className="mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[12px] font-medium">
                <FileSpreadsheet className="h-4 w-4" /> {fileName} · {formatNumber(rows.length)} rows · {headers.length} columns
              </p>
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcw className="h-3.5 w-3.5" /> Change file
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {IMPORT_FIELDS.map((field) => (
                <Field
                  key={field.key}
                  label={
                    <span>
                      {field.label}
                      {field.required ? <span className="ml-0.5 text-coral">*</span> : null}
                    </span>
                  }
                >
                  <Select
                    value={mapping[field.key] ?? ""}
                    onChange={(e) => setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className={`h-9 rounded-xl text-[11.5px] ${field.required && !mapping[field.key] ? "border-coral/60" : ""}`}
                  >
                    <option value="">Not mapped</option>
                    {headers.map((header) => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </Select>
                </Field>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={validate} loading={validating}>
                Validate {formatNumber(rows.length)} rows
              </Button>
            </div>
          </div>
        ) : null}

        {step === "validated" && result ? (
          <div className="mt-5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                ["Total rows", result.summary.total],
                ["Valid", result.summary.valid],
                ["New", result.summary.newAccounts],
                ["Updates", result.summary.updates],
                ["Errors", result.summary.errors],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-2xl border border-ink/10 bg-mist/50 p-3">
                  <p className="text-[9.5px] uppercase tracking-wider text-muted">{String(label)}</p>
                  <p className="num mt-0.5 text-[18px] font-semibold">{formatNumber(Number(value))}</p>
                </div>
              ))}
            </div>

            {result.errors.length ? (
              <div className="mt-3 rounded-2xl border border-coral/30 bg-[#FBEAE4]/50 p-3">
                <p className="text-[11px] font-semibold text-coral">Row errors (first {result.errors.length})</p>
                <ul className="mt-1.5 space-y-1">
                  {result.errors.map((row, i) => (
                    <li key={i} className="text-[10.5px] text-[#8A3B28]">
                      Row {row.rowNumber} · {row.field}: {row.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-3 overflow-x-auto rounded-2xl border border-ink/10">
              <table className="w-full min-w-[620px] text-left text-[11px]">
                <thead className="bg-[#FAFAFA] text-[9.5px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Account</th>
                    <th className="px-3 py-2">Borrower</th>
                    <th className="px-3 py-2">City</th>
                    <th className="px-3 py-2">Outstanding</th>
                    <th className="px-3 py-2">DPD</th>
                    <th className="px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {result.preview.map((row) => (
                    <tr key={row.rowNumber} className="border-t border-line-soft/70">
                      <td className="px-3 py-2 num text-muted">{row.rowNumber}</td>
                      <td className="px-3 py-2 num">{row.account}</td>
                      <td className="px-3 py-2">{row.borrower}</td>
                      <td className="px-3 py-2">{row.city}</td>
                      <td className="px-3 py-2 num">{formatINR(row.outstanding, { compact: true })}</td>
                      <td className="px-3 py-2 num">{row.dpd}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${row.action === "CREATE" ? "bg-lime" : "bg-mist"}`}>
                          {row.action}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] text-muted">
                Validation is stored against this import job. Committing applies {result.summary.valid} rows in one controlled run.
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={reset}>Cancel</Button>
                <Button onClick={commit} loading={committing} disabled={result.summary.valid === 0}>
                  Commit import
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {step === "done" && committed ? (
          <div className="mt-5 rounded-2xl border border-lime-deep/40 bg-lime/30 p-5 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7" />
            <p className="mt-2 text-[16px] font-semibold">Import committed</p>
            <p className="mt-1 text-[12px] text-ink/70">
              {committed.created} new cases created · {committed.updated} existing cases updated · {committed.assigned} auto-allocated · {committed.skipped} skipped.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Button variant="dark" size="sm" onClick={reset}>Import another file</Button>
              <Button variant="outline" size="sm" onClick={() => router.push("/portfolio")}>Open case explorer</Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="rounded-[24px] border border-ink/15 bg-white">
        <div className="flex items-center justify-between border-b border-line-soft px-5 py-3">
          <h3 className="text-[14px] font-semibold">Import history</h3>
          <span className="text-[10.5px] text-muted">{jobs.length} batches</span>
        </div>
        {jobs.length === 0 ? (
          <EmptyState title="No imports yet" body="Your first validated batch will appear here." compact />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[11.5px]">
              <thead className="bg-[#FAFAFA] text-[9.5px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-4 py-2.5">Portfolio</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Rows</th>
                  <th className="px-4 py-2.5">Valid</th>
                  <th className="px-4 py-2.5">Duplicates</th>
                  <th className="px-4 py-2.5">Errors</th>
                  <th className="px-4 py-2.5">Created</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-t border-line-soft/70">
                    <td className="px-4 py-2.5 font-medium">{job.fileName}</td>
                    <td className="px-4 py-2.5 text-muted">{job.portfolioName}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${job.status === "COMPLETED" ? "bg-lime" : "bg-mist"}`}>
                        {job.status.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 num">{job.totalRows}</td>
                    <td className="px-4 py-2.5 num">{job.validRows}</td>
                    <td className="px-4 py-2.5 num">{job.duplicateRows}</td>
                    <td className="px-4 py-2.5 num">{job.errorRows}</td>
                    <td className="px-4 py-2.5 text-muted">{formatDate(job.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
