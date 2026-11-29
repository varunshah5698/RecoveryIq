import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/ui/logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Command centre", href: "/dashboard" },
      { label: "Portfolio & cases", href: "/portfolio" },
      { label: "Risk intelligence", href: "/risk" },
      { label: "Field operations", href: "/field" },
    ],
  },
  {
    title: "Operations",
    links: [
      { label: "Digital recovery", href: "/digital" },
      { label: "Payments & PTP", href: "/payments" },
      { label: "Borrower sentiment", href: "/sentiment" },
      { label: "Compliance & audit", href: "/compliance" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="relative isolate overflow-hidden bg-night text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_20%_0%,rgba(185,255,102,0.06),transparent_60%)]" />

      <div className="relative mx-auto max-w-[1200px] px-6 lg:px-10">
        <div className="grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] lg:gap-10">
          <div>
            <Logo inverse />
            <p className="mt-4 max-w-[30ch] text-[12.5px] leading-relaxed text-white/55">
              Debt recovery software for banks and NBFCs. One case. One trail. Full visibility.
            </p>
            <Link
              href="/login?next=/dashboard"
              className="group mt-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-lime transition-colors hover:text-lime-deep"
            >
              Open the demo
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>

          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="font-mono text-[9px] tracking-[0.04em] text-white/35">{column.title}</p>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={`/login?next=${encodeURIComponent(link.href)}`}
                      className="text-[12.5px] text-white/60 transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 py-6 font-mono text-[9.5px] leading-relaxed text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} RecoverIQ · synthetic demonstration data</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>No live banking connection</span>
            <span className="hidden h-2.5 w-px bg-white/15 sm:block" aria-hidden />
            <span>No bureau connection</span>
            <span className="hidden h-2.5 w-px bg-white/15 sm:block" aria-hidden />
            <span>Sandbox payments</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
