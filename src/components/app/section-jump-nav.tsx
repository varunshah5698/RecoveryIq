"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function SectionJumpNav({ sections }: { sections: { id: string; label: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const ids = sections.map((section) => section.id).join("|");

  useEffect(() => {
    const elements = ids
      .split("|")
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (!visible.length) return;
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        setActive(visible[0].target.id);
      },
      { rootMargin: "-140px 0px -55% 0px", threshold: 0 }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [ids]);

  return (
    <nav
      aria-label="Command centre sections"
      className="sticky top-[60px] z-20 -mx-4 mb-4 border-y border-ink/10 bg-mist/90 px-4 backdrop-blur lg:-mx-6 lg:px-6"
    >
      <ul className="scrollbar-none flex items-center gap-1 overflow-x-auto py-1.5">
        {sections.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              aria-current={active === section.id ? "true" : undefined}
              className={cn(
                "inline-flex h-7 items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium transition-colors",
                active === section.id ? "bg-ink text-white" : "text-ink/60 hover:bg-white hover:text-ink"
              )}
            >
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
