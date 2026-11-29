import { MarketingNav } from "@/components/landing/nav";
import { RecoveryEngine } from "@/components/landing/engine";
import {
  CtaSection,
  DemoNote,
  ModulesSection,
  ScoringSection,
  SecuritySection,
} from "@/components/landing/sections";
import { MarketingFooter } from "@/components/landing/footer";

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-stock">
      <MarketingNav />
      <main id="main">
        <RecoveryEngine />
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
