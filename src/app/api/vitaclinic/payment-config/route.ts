import { NextResponse } from "next/server";
import { getAcceptJsConfig, getPatientCheckoutReadiness } from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

/** Public Accept.js client keys for patient_checkout (flag-gated). */
export async function GET() {
  const readiness = await getPatientCheckoutReadiness();
  const config = await getAcceptJsConfig();
  if (!config.ok) {
    return NextResponse.json(
      { ok: false, error: config.error, code: config.code, readiness },
      { status: config.code === "flag_off" ? 403 : 502 },
    );
  }
  return NextResponse.json({
    ok: true,
    apiLoginId: config.apiLoginId,
    publicClientKey: config.publicClientKey,
    acceptJsUrl: config.acceptJsUrl,
    readiness: {
      ready: readiness.ready,
      shopEnabled: readiness.shopEnabled,
      listedProductCount: readiness.listedProductCount,
      acceptJsAvailable: readiness.acceptJsAvailable,
      payoutEligible: readiness.payoutEligible,
      blockers: readiness.blockers,
    },
  });
}
