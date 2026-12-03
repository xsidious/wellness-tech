import { PageHeader } from "@/components/portal/Workspace";
import { TrainingModules } from "@/components/TrainingModules";
import { requireUser } from "@/lib/guard";

export default async function PortalTrainingPage() {
  await requireUser();
  return (
    <div className="ws-stack">
      <PageHeader
        kicker="Resources"
        title="Training"
        lede="Onboarding, ordering, peptide tools, exosome, device, and compliance modules for your team."
      />
      <TrainingModules mode="portal" />
    </div>
  );
}
