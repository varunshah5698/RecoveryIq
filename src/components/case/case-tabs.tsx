"use client";

import { useEffect, useState } from "react";
import { Tabs } from "@/components/ui/tabs";

export function CaseTabs({
  tabs,
  initialTab,
}: {
  tabs: { id: string; label: string; count?: number; content: React.ReactNode }[];
  initialTab?: string;
}) {
  const fallback = tabs[0]?.id ?? "overview";
  const idKey = tabs.map((tab) => tab.id).join(",");
  const [active, setActive] = useState(() =>
    initialTab && idKey.split(",").includes(initialTab) ? initialTab : fallback
  );
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];

  /* A notification can point at a tab while this case is already open. */
  useEffect(() => {
    if (initialTab && idKey.split(",").includes(initialTab)) setActive(initialTab);
  }, [initialTab, idKey]);

  function select(id: string) {
    setActive(id);

    /* Keep the address bar shareable without a server round trip. */
    const url = new URL(window.location.href);
    if (id === fallback) url.searchParams.delete("tab");
    else url.searchParams.set("tab", id);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  return (
    <div>
      <div className="sticky top-[60px] z-20 -mx-4 border-y border-ink/10 bg-mist/95 px-4 py-2 backdrop-blur lg:-mx-6 lg:px-6">
        <div className="scrollbar-none max-w-full overflow-x-auto rounded-full border border-ink/12 bg-white/90 p-1">
          <Tabs
            tabs={tabs.map(({ id, label, count }) => ({ id, label, count }))}
            active={active}
            onChange={select}
            className="gap-0.5"
          />
        </div>
      </div>
      <div className="pt-4" id="case-tab-panel" role="tabpanel" aria-label={current?.label}>
        {current?.content}
      </div>
    </div>
  );
}
