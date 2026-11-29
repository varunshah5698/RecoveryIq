"use client";

import { useState } from "react";
import { Tabs } from "./tabs";

export function PanelTabs({
  tabs,
  initialTab,
  className,
}: {
  tabs: { id: string; label: string; count?: number; content: React.ReactNode }[];
  initialTab?: string;
  className?: string;
}) {
  const [active, setActive] = useState(
    initialTab && tabs.some((tab) => tab.id === initialTab) ? initialTab : tabs[0]?.id ?? ""
  );
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];
  return (
    <div className={className}>
      <Tabs tabs={tabs.map(({ id, label, count }) => ({ id, label, count }))} active={active} onChange={setActive} />
      <div className="pt-4">{current?.content}</div>
    </div>
  );
}
