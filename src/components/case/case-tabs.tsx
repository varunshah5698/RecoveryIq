"use client";

import { useState } from "react";
import { Tabs } from "@/components/ui/tabs";

export function CaseTabs({
  tabs,
}: {
  tabs: { id: string; label: string; count?: number; content: React.ReactNode }[];
}) {
  const [active, setActive] = useState(tabs[0]?.id ?? "overview");
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];

  return (
    <div>
      <div className="sticky top-[60px] z-20 -mx-4 border-y border-ink/10 bg-mist/95 px-4 py-2 backdrop-blur lg:-mx-6 lg:px-6">
        <div className="scrollbar-none max-w-full overflow-x-auto rounded-full border border-ink/12 bg-white/90 p-1">
          <Tabs
            tabs={tabs.map(({ id, label, count }) => ({ id, label, count }))}
            active={active}
            onChange={setActive}
            className="gap-0.5"
          />
        </div>
      </div>
      <div className="pt-4">{current?.content}</div>
    </div>
  );
}
