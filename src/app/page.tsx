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

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-stock">
      <MarketingNav />
      <main id="main">
        <RecoveryEngine />
        <TrailHandoff />
        <ChapterRail />
        <ModulesSection />
        <ScoringSection />
        <SecuritySection />
        <CtaSection />
        <DemoNote />
      </main>
      <MarketingFooter />
    </div>
  );
}
