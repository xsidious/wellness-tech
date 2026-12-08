import { NextResponse } from "next/server";
import { createPatientCheckoutOrder } from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

type ShippingAddress = {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postal: string;
  country?: string;
};

type CheckoutItem = {
  sku?: string;
  product_id?: string;
  family_key?: string;
  quantity: number;
};

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function parseShipping(value: unknown): ShippingAddress | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const line1 = asString(raw.line1);
  const city = asString(raw.city);
  const state = asString(raw.state);
  const postal = asString(raw.postal);
  if (!line1 || !city || state.length < 2 || postal.length < 3) return null;
  const line2 = asString(raw.line2) || undefined;
  const country = asString(raw.country) || undefined;
  return { line1, line2, city, state, postal, country };
}

function parseItems(value: unknown): CheckoutItem[] | null {
  if (!Array.isArray(value) || value.length < 1) return null;
  const items: CheckoutItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const raw = entry as Record<string, unknown>;
    const quantity = Number(raw.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) return null;
    const sku = asString(raw.sku) || undefined;
    const product_id = asString(raw.product_id) || undefined;
    const family_key = asString(raw.family_key) || undefined;
    if (!sku && !product_id && !family_key) return null;
    items.push({ sku, product_id, family_key, quantity });
  }
  return items;
}

/** Create unpaid VitaClinic patient_checkout order. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "Invalid checkout payload." }, { status: 400 });
  }

  const externalOrderId = asString(body.externalOrderId);
  const externalPatientId = asString(body.externalPatientId);
  const email = asString(body.email);
  const firstName = asString(body.firstName);
  const lastName = asString(body.lastName);
  const dateOfBirth = asString(body.dateOfBirth);
  const phone = asString(body.phone) || undefined;
  const shippingAddress = parseShipping(body.shippingAddress);
  const items = parseItems(body.items);
  const shippingMethodRaw = asString(body.shippingMethod);
  const shippingMethod =
    shippingMethodRaw === "ground" || shippingMethodRaw === "overnight"
      ? shippingMethodRaw
      : undefined;
  const intakeCategoryRaw = asString(body.intakeCategory);
  const intakeCategory =
    intakeCategoryRaw === "async" || intakeCategoryRaw === "hormone" ? intakeCategoryRaw : undefined;
  const intakeResponses =
    body.intakeResponses && typeof body.intakeResponses === "object"
      ? (body.intakeResponses as Record<string, unknown>)
      : undefined;

  if (
    !externalOrderId ||
    !externalPatientId ||
    !email.includes("@") ||
    !firstName ||
    !lastName ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
    !shippingAddress ||
    !items
  ) {
    return NextResponse.json({ ok: false, error: "Invalid checkout payload." }, { status: 400 });
  }

  const result = await createPatientCheckoutOrder({
    externalOrderId,
    externalPatientId,
    email,
    phone,
    firstName,
    lastName,
    dateOfBirth,
    shippingAddress,
    items,
    shippingMethod,
    intakeResponses,
    intakeCategory,
  });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, readiness: result.readiness },
      { status: 409 },
    );
  }

  return NextResponse.json({
    ok: true,
    orderId: result.orderId,
    patientId: result.patientId,
    checkout: result.checkout,
    status: result.status,
    totalCents: result.totalCents,
  });
}
