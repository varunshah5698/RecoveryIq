import { MarketingNav } from "@/components/landing/nav";
import { RecoveryEngine } from "@/components/landing/engine";
import {
  ChapterRail,
  CtaSection,
  DemoNote,
  ModulesSection,
  ScoringSection,
  SecuritySection,
  TrailHandoff,
} from "@/components/landing/sections";
import { MarketingFooter } from "@/components/landing/footer";
import { PixelFxLab } from "@/components/fx/pixel-fx-lab";
import { PixelCursor } from "@/components/fx/pixel-cursor";

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-stock">
      <MarketingNav />
      <main id="main">
        <RecoveryEngine />
        <TrailHandoff />
        <ChapterRail />
        <ModulesSection />
        <PixelFxLab />
        <ScoringSection />
        <SecuritySection />
        <CtaSection />
        <DemoNote />
      </main>
      <MarketingFooter />
      <PixelCursor />
    </div>
  );
}
