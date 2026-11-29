"use client";

import { useState } from "react";
import { FolderSearch, Upload } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { CaseExplorer } from "./case-explorer";
import { ImportPanel } from "./import-panel";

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

export function PortfolioWorkspace({
  counts,
  canExport,
  canImport,
  portfolios,
  jobs,
  initialTab,
  initialQuery,
}: {
  counts: { all: number; open: number; unassigned: number; highRisk: number; disputed: number; paid: number; closed: number };
  canExport: boolean;
  canImport: boolean;
  portfolios: { id: string; name: string; code: string; clientName: string }[];
  jobs: JobRow[];
  initialTab: string;
  initialQuery: string;
}) {
  const [tab, setTab] = useState(initialTab === "import" ? "import" : "cases");

  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="scrollbar-none max-w-full overflow-x-auto rounded-full border border-ink/12 bg-white p-1">
          <Tabs
            tabs={[
              { id: "cases", label: "Case explorer", count: counts.all },
              { id: "import", label: "Import portfolio" },
            ]}
            active={tab}
            onChange={setTab}
            className="gap-0.5"
          />
        </div>
        <span className="hidden items-center gap-1.5 pr-1 text-[10px] text-muted sm:flex">
          {tab === "cases" ? <FolderSearch className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
          {tab === "cases" ? "Server-side pagination · scoped by role" : "Validated, duplicate-safe intake"}
        </span>
      </div>
      {tab === "cases" ? (
        <CaseExplorer counts={counts} canExport={canExport} initialQuery={initialQuery} />
      ) : (
        <ImportPanel portfolios={portfolios} jobs={jobs} canImport={canImport} />
      )}
    </div>
  );
}
