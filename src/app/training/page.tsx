import type { Metadata } from "next";
import { MarketingShell } from "@/components/MarketingShell";
import { TrainingModules } from "@/components/TrainingModules";
import { buildSeoMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildSeoMetadata({
  title: "Training",
  description:
    "Practice onboarding, ordering, peptide tools, exosome, and device training for licensed practices on Wellness Tech Distribution.",
  canonicalPath: "/training",
});

export default function TrainingPage() {
  return (
    <MarketingShell>
      <section className="wrap page-banner stack">
        <span className="kicker">Training</span>
        <h1>Get your team ready before the first order.</h1>
        <p className="lede">
          Six short modules cover onboarding, ordering, peptide tools, exosome, the Celexo PRO device, and
          compliance. Live sessions are available on request.
        </p>
      </section>
      <section className="wrap section">
        <TrainingModules mode="public" />
      </section>
    </MarketingShell>
  );
}
