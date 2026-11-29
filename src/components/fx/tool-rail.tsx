"use client";

import { PixelProgress } from "@/components/fx/interactions";
import { CommandPalette } from "@/components/fx/command-palette";
import { AccentSwitcher } from "@/components/fx/accent-switcher";
import { SettingsDock } from "@/components/fx/settings-dock";
import { ShortcutOverlay } from "@/components/fx/shortcut-overlay";
import { PageBeam } from "@/components/fx/page-beam";

/**
 * The floating tool rail. One fixed stack, so the individual controls can never
 * drift apart or collide with page content.
 */
export function ToolRail() {
  return (
    <div className="fixed bottom-5 right-5 z-[93] hidden flex-col items-end gap-2 lg:flex">
      <CommandPalette />
      <AccentSwitcher />
      <SettingsDock />
      <ShortcutOverlay />
    </div>
  );
}

export function GlobalChrome() {
  return (
    <>
      <PixelProgress />
      <PageBeam />
      <ToolRail />
    </>
  );
}
