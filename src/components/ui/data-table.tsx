"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Search, SlidersHorizontal } from "lucide-react";
import { cn, toCsv } from "@/lib/utils";
import { Button } from "./button";
import { EmptyState } from "./empty";
import { Select } from "./input";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string | number;
  className?: string;
  headerClassName?: string;
}

export interface TableFilter {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  getValue: (row: never) => string;
}

interface DataTableProps<T> {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  searchKeys?: (keyof T)[];
  filters?: {
    key: string;
    label: string;
    options: { value: string; label: string }[];
    getValue: (row: T) => string;
  }[];
  pageSize?: number;
  emptyTitle?: string;
  emptyBody?: string;
  exportName?: string;
  canExport?: boolean;
  onExport?: (rows: T[]) => void;
  toolbar?: ReactNode;
  loading?: boolean;
  compact?: boolean;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchKeys,
  filters = [],
  pageSize = 10,
  emptyTitle = "Nothing here yet",
  emptyBody = "Records will appear here once available.",
  exportName,
  canExport = false,
  onExport,
  toolbar,
  loading,
  compact,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [filterState, setFilterState] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => {
    let result = [...rows];
    if (query.trim() && searchKeys?.length) {
      const q = query.trim().toLowerCase();
      result = result.filter((row) =>
        searchKeys.some((key) => String(row[key] ?? "").toLowerCase().includes(q))
      );
    }
    for (const filter of filters) {
      const value = filterState[filter.key];
      if (value) result = result.filter((row) => filter.getValue(row) === value);
    }
    if (sort) {
      const column = columns.find((c) => c.key === sort.key);
      if (column?.sortValue) {
        result.sort((a, b) => {
          const av = column.sortValue!(a);
          const bv = column.sortValue!(b);
          if (av === bv) return 0;
          const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
          return sort.dir === "asc" ? cmp : -cmp;
        });
      }
    }
    return result;
  }, [rows, query, searchKeys, filters, filterState, sort, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, filterState]);

  const toggleSort = (key: string) => {
    if (!columns.find((c) => c.key === key)?.sortValue) return;
    setSort((prev) =>
      prev?.key === key ? (prev.dir === "asc" ? { key, dir: "desc" } : null) : { key, dir: "asc" }
    );
  };

  const handleExport = () => {
    if (onExport) return onExport(filtered);
    const exportRows = filtered.map((row) => {
      const out: Record<string, unknown> = {};
      for (const col of columns) {
        const raw = col.exportValue
          ? col.exportValue(row)
          : (row as Record<string, unknown>)[col.key];
        out[col.header] = raw ?? "";
      }
      return out;
    });
    const csv = toCsv(exportRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName ?? "recoveriq-export"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        {searchKeys?.length ? (
          <div className="relative min-w-[190px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="h-9 w-full rounded-full border border-ink/15 bg-white pl-9 pr-3 text-[12.5px] outline-none transition-colors focus:border-ink focus:ring-2 focus:ring-lime/60"
              aria-label="Search table"
            />
          </div>
        ) : null}
        {filters.length ? (
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors",
              showFilters ? "border-ink bg-ink text-white" : "border-ink/15 bg-white hover:border-ink/40"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </button>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {toolbar}
          {canExport ? (
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
          ) : null}
        </div>
      </div>

      {showFilters && filters.length ? (
        <div className="flex flex-wrap gap-2 border-y border-line-soft bg-mist/50 px-4 py-2.5">
          {filters.map((filter) => (
            <Select
              key={filter.key}
              value={filterState[filter.key] ?? ""}
              onChange={(e) => setFilterState((prev) => ({ ...prev, [filter.key]: e.target.value }))}
              className="h-9 w-auto min-w-[140px] rounded-full text-[12px]"
              aria-label={filter.label}
            >
              <option value="">{filter.label}: All</option>
              {filter.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          ))}
          <button
            onClick={() => setFilterState({})}
            className="rounded-full px-3 text-[12px] font-medium text-muted hover:text-ink"
          >
            Reset
          </button>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-y border-line-soft bg-[#FAFAFA]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted",
                    col.headerClassName
                  )}
                >
                  <button
                    className={cn(
                      "inline-flex items-center gap-1 text-left",
                      col.sortValue ? "hover:text-ink" : "cursor-default"
                    )}
                    onClick={() => toggleSort(col.key)}
                    aria-label={`Sort by ${col.header}`}
                  >
                    {col.header}
                    {sort?.key === col.key ? (
                      sort.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                    ) : null}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-line-soft">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3.5">
                      <div className="skeleton h-3.5 w-full max-w-[120px] rounded" />
                    </td>
                  ))}
                </tr>
              ))
            ) : pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState title={emptyTitle} body={emptyBody} compact />
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr key={rowKey(row)} className="table-row-hover border-b border-line-soft/80 last:border-0">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn("px-4 text-[12.5px] text-ink", compact ? "py-2.5" : "py-3", col.className)}
                    >
                      {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-4 py-3">
        <p className="text-[11.5px] text-muted num">
          {filtered.length === 0
            ? "0 records"
            : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} of ${filtered.length}`}
        </p>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="rounded-full border border-ink/15 p-1.5 hover:bg-mist disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 text-[11.5px] num text-muted">
            {safePage} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="rounded-full border border-ink/15 p-1.5 hover:bg-mist disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
