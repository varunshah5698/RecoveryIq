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
import { InteractionLab } from "@/components/fx/interaction-lab";
import { PixelFxLab } from "@/components/fx/pixel-fx-lab";
import { PixelCursor } from "@/components/fx/pixel-cursor";
import { GlobalChrome } from "@/components/fx/tool-rail";
import { PrefsProvider } from "@/components/fx/prefs";
import { FaqAccordion } from "@/components/fx/faq-accordion";
import { GroqTerminal } from "@/components/assistant/groq-terminal";

export default function LandingPage() {
  return (
    <PrefsProvider>
    <div className="min-h-[100dvh] bg-stock">
      <GlobalChrome />
      <MarketingNav />
      <main id="main">
        <RecoveryEngine />
        <TrailHandoff />
        <ChapterRail />
        <InteractionLab />
        <ModulesSection />
        <PixelFxLab />
        <ScoringSection />
        <SecuritySection />
        <CtaSection />
        <FaqAccordion />
        <DemoNote />
      </main>
      <MarketingFooter />
      <PixelCursor />
      <GroqTerminal />
    </div>
    </PrefsProvider>
  );
}
