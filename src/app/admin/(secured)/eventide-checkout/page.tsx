import { getPatientCheckoutReadiness } from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

export default async function EventideCheckoutReadinessPage() {
  const readiness = await getPatientCheckoutReadiness();

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-stone-500">Eventide / VitaRelay</p>
        <h1 className="mt-1 text-2xl font-semibold text-stone-900">Patient checkout readiness</h1>
        <p className="mt-2 text-sm text-stone-600">
          Patient pays on our domain; VitaRelay is merchant of record; pharmacy ships; markup accrues to your
          payouts. This page is read-only and does not place orders or send email.
        </p>
      </div>

      <div
        className={`rounded-xl border px-4 py-3 text-sm ${
          readiness.ready ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-950"
        }`}
      >
        {readiness.ready
          ? "Ready to process patient_checkout once you flip PATIENT_CHECKOUT_ENABLED and wire the storefront UI."
          : "Not ready yet — finish Eventide Vita Clinic setup first."}
      </div>

      <dl className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-stone-500">Feature flag</dt>
          <dd className="font-medium">{readiness.featureFlag ? "on" : "off"}</dd>
        </div>
        <div>
          <dt className="text-stone-500">API key</dt>
          <dd className="font-medium">{readiness.keyConfigured ? "configured" : "missing"}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Shop enabled</dt>
          <dd className="font-medium">{readiness.shopEnabled ? "yes" : "no"}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Listed products</dt>
          <dd className="font-medium">{readiness.listedProductCount}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Accept.js / Vita Clinic</dt>
          <dd className="font-medium">{readiness.acceptJsAvailable ? "available" : "blocked"}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Payout eligible</dt>
          <dd className="font-medium">
            {readiness.payoutEligible ? "yes" : "no"}
            {readiness.payoutStatus ? ` (${readiness.payoutStatus})` : ""}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-stone-500">Shop / org</dt>
          <dd className="font-mono text-xs text-stone-700">
            shop={readiness.shop.shopId || "—"} · org={readiness.shop.orgId || "—"} · catalog=
            {readiness.shop.catalogVersion || "—"}
          </dd>
        </div>
      </dl>

      {readiness.blockers.length ? (
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
          <h2 className="text-sm font-semibold text-stone-900">Blockers</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
            {readiness.blockers.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-xl border border-stone-200 p-4 text-sm text-stone-600">
        <p className="font-medium text-stone-900">Eventide login needed to finish</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Activate this org as an active Vita Clinic (fixes not_vita_clinic on Accept.js).</li>
          <li>Enable the patient shop and list products at retail (cost + markup) prices.</li>
          <li>Complete Routable payout onboarding so markup can pay out.</li>
          <li>Keep Practice API for staff wholesale; use patient_checkout only for DTC.</li>
        </ol>
      </div>
    </div>
  );
}
