import Link from "next/link";
import { equipmentCatalog } from "@/lib/equipment-catalog";
import { exosomeCatalog } from "@/lib/exosome-catalog";

type Mode = "public" | "portal";

type Module = {
  id: string;
  kicker: string;
  title: string;
  summary: string;
  steps: string[];
  linkLabel: string;
  publicHref: string;
  portalHref: string;
};

const celexo = equipmentCatalog[0];

function modules(): Module[] {
  return [
    {
      id: "onboarding",
      kicker: "Module 1",
      title: "Practice onboarding",
      summary: "Get a licensed practice live: account, credentials, team, and ship-to address.",
      steps: [
        "Create your practice account and sign in.",
        "Verify your prescriber NPI and license so the right catalog tier unlocks.",
        "Add prescribers and staff, then load the practice location and ship-to.",
        "Finish onboarding settings.",
      ],
      linkLabel: "Open launch checklist",
      publicHref: "/signup",
      portalHref: "/portal/resources",
    },
    {
      id: "ordering",
      kicker: "Module 2",
      title: "Ordering and prescriptions",
      summary: "From catalog to a shipped order: how a prescription line moves through fulfillment.",
      steps: [
        "Browse the 503A / 503B marketplace and add lines to one cart.",
        "Place the order. Prescription lines wait for a prescriber to write the eScript.",
        "Clear script requests, then watch the order ship with tracking.",
        "Devices and supplies can ride on the same cart and invoice.",
      ],
      linkLabel: "Open the marketplace",
      publicHref: "/products",
      portalHref: "/portal/catalog",
    },
    {
      id: "peptides",
      kicker: "Module 3",
      title: "Peptide reconstitution and patient handouts",
      summary: "Use the built-in helper and printable guides instead of writing your own.",
      steps: [
        "Use the reconstitution and dosing calculator for vial math.",
        "Print injection and storage handouts for each patient.",
        "Keep certificates of analysis in your CoA library by SKU and lot.",
      ],
      linkLabel: "Open calculators",
      publicHref: "/login",
      portalHref: "/portal/resources/calculator",
    },
    {
      id: "exosome",
      kicker: "Module 4",
      title: "Exosome",
      summary: `Product and protocol walkthrough for the ${exosomeCatalog.length}-line exosome catalog.`,
      steps: [
        "Learn which lines are topical and which are exosome-infused topicals.",
        "Review intended use, labeling, and the handling notes that apply to each line.",
        "Pair professional-care lines with in-clinic protocols.",
        "Orders are paid through a KIAN Privé pay link. Ask us to send one.",
      ],
      linkLabel: "See the exosome lines",
      publicHref: "/exosomes",
      portalHref: "/exosomes",
    },
    {
      id: "device",
      kicker: "Module 5",
      title: `${celexo.name} device training`,
      summary: `${celexo.form}. Hands-on walkthrough of all four handpieces and protocol switching.`,
      steps: celexo.handpieces.map((hp) => `${hp.name} (${hp.role}): ${hp.detail}`),
      linkLabel: "See the device",
      publicHref: "/supplies",
      portalHref: "/supplies",
    },
    {
      id: "compliance",
      kicker: "Module 6",
      title: "503A / 503B compliance basics",
      summary: "What each pharmacy channel can and cannot supply, and what stays with the pharmacy.",
      steps: [
        "Know the difference between 503A patient-specific and 503B outsourcing products.",
        "Understand why a prescription is required and who holds the pharmacy records.",
        "Keep patient-facing claims within each product's intended use.",
      ],
      linkLabel: "Read the compliance overview",
      publicHref: "/compliance",
      portalHref: "/compliance",
    },
  ];
}

export function TrainingModules({ mode }: { mode: Mode }) {
  const requestHref = mode === "portal" ? "/portal/support" : "/contact";
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="grid-2">
        {modules().map((m) => (
          <article className="card" key={m.id} id={m.id}>
            <span className="kicker">{m.kicker}</span>
            <b style={{ fontSize: 20 }}>{m.title}</b>
            <span>{m.summary}</span>
            <ul className="equipment-highlights">
              {m.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
            <Link className="ws-text-link" href={mode === "portal" ? m.portalHref : m.publicHref}>
              {m.linkLabel}
            </Link>
          </article>
        ))}
      </div>
      <article className="panel stack">
        <b>Request live training</b>
        <span>
          Onboarding calls, device walkthroughs, and exosome protocol sessions are scheduled by the distribution
          desk. Tell us your practice and which modules you want.
        </span>
        <span className="muted">Admin@thewellnesstech.com · 877-847-6423</span>
        <div>
          <Link className="btn btn-accent" href={requestHref}>
            {mode === "portal" ? "Message support" : "Contact the team"}
          </Link>
        </div>
      </article>
    </div>
  );
}
