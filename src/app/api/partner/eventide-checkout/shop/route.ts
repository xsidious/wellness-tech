import { NextResponse } from "next/server";
import { getPatientCheckoutReadiness } from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.WT_PARTNER_ORDER_SECRET?.trim();
  if (!secret) return false;
  const header = req.headers.get("authorization") || "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const alt = req.headers.get("x-partner-secret")?.trim() || "";
  return bearer === secret || alt === secret;
}

const VITACLINIC_BASE =
  process.env.VITARELAY_VITACLINIC_API_BASE_URL?.replace(/\/$/, "") ||
  "https://vitarelay.com/api/public/v1";

function apiKey() {
  return (
    process.env.VITARELAY_VITACLINIC_API_KEY?.trim() ||
    process.env.VITARELAY_API_KEY?.trim() ||
    process.env.EVENTIDE_API_KEY?.trim() ||
    ""
  );
}

/** Partner catalog snapshot for mapping KIAN cart lines → VitaClinic items. */
export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const readiness = await getPatientCheckoutReadiness();
  const key = apiKey();
  if (!key) {
    return NextResponse.json({ ok: false, error: "VitaClinic API key missing.", readiness }, { status: 502 });
  }

  const res = await fetch(`${VITACLINIC_BASE}/shop`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: data?.error?.message || data?.message || `HTTP ${res.status}`, readiness },
      { status: 502 },
    );
  }

  const products = data?.products || data?.data?.products || [];
  return NextResponse.json({ ok: true, products, readiness });
}
