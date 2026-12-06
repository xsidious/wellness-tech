import { NextResponse } from "next/server";
import { requireUser, rolesOf } from "@/lib/guard";
import { getPatientCheckoutReadiness } from "@/lib/vitaclinic-checkout";

/** Admin-only readiness probe. Does not create orders or send email. */
export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user || !rolesOf(user.roles).includes("admin")) {
    return NextResponse.json({ ok: false, error: "Admin only." }, { status: 401 });
  }

  const readiness = await getPatientCheckoutReadiness();
  return NextResponse.json({ ok: true, readiness });
}
