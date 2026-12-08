import { NextResponse } from "next/server";
import {
  createPatientCheckoutOrder,
  getAcceptJsConfig,
  getPatientCheckoutReadiness,
  payPatientCheckoutOrder,
} from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.WT_PARTNER_ORDER_SECRET?.trim();
  if (!secret) return false;
  const header = req.headers.get("authorization") || "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const alt = req.headers.get("x-partner-secret")?.trim() || "";
  return bearer === secret || alt === secret;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Partner (KIAN) Eventide MoR checkout:
 * create patient + intake + unpaid patient_checkout order → Accept.js pay.
 * Auth: WT_PARTNER_ORDER_SECRET.
 */
export async function POST(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });
  }

  const externalOrderId = asString(body.externalOrderId);
  const externalPatientId = asString(body.externalPatientId);
  const email = asString(body.email);
  const firstName = asString(body.firstName);
  const lastName = asString(body.lastName);
  const dateOfBirth = asString(body.dateOfBirth);
  const phone = asString(body.phone) || undefined;
  const opaque =
    body.opaqueData && typeof body.opaqueData === "object"
      ? (body.opaqueData as Record<string, unknown>)
      : null;
  const dataDescriptor = typeof opaque?.dataDescriptor === "string" ? opaque.dataDescriptor.trim() : "";
  const dataValue = typeof opaque?.dataValue === "string" ? opaque.dataValue.trim() : "";
  const shipping =
    body.shippingAddress && typeof body.shippingAddress === "object"
      ? (body.shippingAddress as Record<string, unknown>)
      : null;
  const items = Array.isArray(body.items) ? body.items : [];
  const intakeResponses =
    body.intakeResponses && typeof body.intakeResponses === "object"
      ? (body.intakeResponses as Record<string, unknown>)
      : null;

  if (
    !externalOrderId ||
    !externalPatientId ||
    !email.includes("@") ||
    !firstName ||
    !lastName ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
    !shipping ||
    !items.length ||
    !dataDescriptor ||
    !dataValue ||
    !intakeResponses
  ) {
    return NextResponse.json({ ok: false, error: "Invalid Eventide checkout payload." }, { status: 400 });
  }

  const created = await createPatientCheckoutOrder({
    externalOrderId,
    externalPatientId,
    email,
    phone,
    firstName,
    lastName,
    dateOfBirth,
    shippingAddress: {
      line1: asString(shipping.line1),
      line2: asString(shipping.line2) || undefined,
      city: asString(shipping.city),
      state: asString(shipping.state),
      postal: asString(shipping.postal),
      country: asString(shipping.country) || "US",
    },
    items: items.map((entry) => {
      const row = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      return {
        sku: asString(row.sku) || undefined,
        product_id: asString(row.product_id) || undefined,
        family_key: asString(row.family_key) || undefined,
        quantity: Math.max(1, Number(row.quantity) || 1),
      };
    }),
    intakeResponses,
    intakeCategory: "async",
  });

  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: created.error, readiness: "readiness" in created ? created.readiness : undefined },
      { status: 409 },
    );
  }

  if (!created.orderId) {
    return NextResponse.json({ ok: false, error: "Eventide order missing id." }, { status: 502 });
  }

  const paid = await payPatientCheckoutOrder(
    created.orderId,
    { dataDescriptor, dataValue },
    false,
  );
  if (!paid.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: paid.error,
        eventideOrderId: created.orderId,
        amountCents: created.totalCents ?? null,
      },
      { status: 402 },
    );
  }

  return NextResponse.json({
    ok: true,
    eventideOrderId: paid.orderId,
    patientId: created.patientId,
    transactionId: paid.transactionId,
    paymentStatus: paid.paymentStatus,
    dryRun: paid.dryRun,
    amountCents: created.totalCents ?? null,
    checkout: created.checkout,
  });
}

/** Accept.js keys for partner storefronts (secret required). */
export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  const config = await getAcceptJsConfig();
  if (!config.ok) {
    return NextResponse.json({ ok: false, error: config.error }, { status: 502 });
  }
  const readiness = await getPatientCheckoutReadiness();
  return NextResponse.json({
    ok: true,
    apiLoginId: config.apiLoginId,
    publicClientKey: config.publicClientKey,
    acceptJsUrl: config.acceptJsUrl,
    readiness,
  });
}
