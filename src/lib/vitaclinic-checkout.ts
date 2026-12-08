/**
 * VitaClinic patient-checkout (Eventide / VitaRelay).
 * Patient pays on our domain via Accept.js; VitaRelay is merchant of record;
 * pharmacy is paid; clinic markup accrues to VitaRelay payouts.
 *
 * Practice API wholesale placement stays in eventide.ts — do not mix rails.
 */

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

export function vitaclinicConfigured() {
  return Boolean(apiKey());
}

export function patientCheckoutEnabled() {
  // Eventide Vita Clinic + Accept.js confirmed; default ON unless explicitly disabled.
  const raw = (process.env.PATIENT_CHECKOUT_ENABLED || "true").trim().toLowerCase();
  if (raw === "false" || raw === "0" || raw === "off" || raw === "no") return false;
  return true;
}

function extractAcceptJsKeys(payload: Record<string, unknown> | null | undefined) {
  const root = payload || {};
  const nested =
    root.data && typeof root.data === "object" ? (root.data as Record<string, unknown>) : null;
  const checkout =
    (root.checkout && typeof root.checkout === "object"
      ? (root.checkout as Record<string, unknown>)
      : null) ||
    (nested?.checkout && typeof nested.checkout === "object"
      ? (nested.checkout as Record<string, unknown>)
      : null);
  const publicClientKey = String(
    root.public_client_key ||
      nested?.public_client_key ||
      checkout?.public_client_key ||
      "",
  ).trim();
  const apiLoginId = String(
    root.api_login_id || nested?.api_login_id || checkout?.api_login_id || "",
  ).trim();
  const acceptJsUrl = String(
    root.accept_js_url ||
      nested?.accept_js_url ||
      checkout?.accept_js_url ||
      "https://js.authorize.net/v1/Accept.js",
  ).trim();
  return { publicClientKey, apiLoginId, acceptJsUrl };
}

/** Public Accept.js keys for the storefront (no secrets beyond client key). */
export async function getAcceptJsConfig() {
  if (!patientCheckoutEnabled()) {
    return { ok: false as const, error: "Patient checkout is disabled.", code: "flag_off" };
  }
  const payConfig = await vrFetch<Record<string, unknown>>("/payment-methods/config");
  if (!payConfig.ok) {
    return { ok: false as const, error: payConfig.error, code: payConfig.code || "config_failed" };
  }
  const keys = extractAcceptJsKeys(payConfig.data);
  if (!keys.publicClientKey || !keys.apiLoginId) {
    return { ok: false as const, error: "Accept.js keys missing.", code: "missing_keys" };
  }
  return {
    ok: true as const,
    apiLoginId: keys.apiLoginId,
    publicClientKey: keys.publicClientKey,
    acceptJsUrl: keys.acceptJsUrl,
  };
}

type VrError = { error?: { code?: string; message?: string } | string; message?: string };

async function vrFetch<T>(path: string, init?: RequestInit): Promise<
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; code?: string }
> {
  const key = apiKey();
  if (!key) return { ok: false, status: 0, error: "VitaClinic / VitaRelay API key is not configured." };

  try {
    const res = await fetch(`${VITACLINIC_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers || {}),
      },
      cache: "no-store",
    });
    const text = await res.text();
    let body: VrError & T = {} as VrError & T;
    try {
      body = JSON.parse(text) as VrError & T;
    } catch {
      /* non-json */
    }
    if (!res.ok) {
      const code = typeof body.error === "object" ? body.error?.code : undefined;
      const msg =
        typeof body.error === "string"
          ? body.error
          : body.error?.message || body.message || text.slice(0, 200) || `HTTP ${res.status}`;
      return { ok: false, status: res.status, error: msg, code };
    }
    return { ok: true, status: res.status, data: body as T };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: error instanceof Error ? error.message : "Network error talking to VitaRelay.",
    };
  }
}

export type ShopSnapshot = {
  catalog_version?: string;
  settings?: {
    shop_id?: string;
    org_id?: string;
    is_enabled?: boolean;
    allow_rnd?: boolean;
    consult_markup_pct?: number;
  };
  products?: Array<{
    id?: string;
    sku?: string;
    name?: string;
    price_cents?: number;
    family_key?: string | null;
  }>;
  bundles?: unknown[];
  payout?: {
    payout_eligible?: boolean;
    status?: string;
    onboarding_status?: string;
  };
};

export type PatientCheckoutReadiness = {
  ready: boolean;
  featureFlag: boolean;
  keyConfigured: boolean;
  shopEnabled: boolean;
  listedProductCount: number;
  payoutEligible: boolean;
  payoutStatus: string | null;
  acceptJsAvailable: boolean;
  blockers: string[];
  shop: {
    shopId: string | null;
    orgId: string | null;
    catalogVersion: string | null;
  };
};

/** Read-only readiness probe — does not create patients, orders, or send email. */
export async function getPatientCheckoutReadiness(): Promise<PatientCheckoutReadiness> {
  const featureFlag = patientCheckoutEnabled();
  const keyConfigured = vitaclinicConfigured();
  const blockers: string[] = [];

  if (!keyConfigured) blockers.push("Missing VitaRelay API key.");
  if (!featureFlag) blockers.push('Set PATIENT_CHECKOUT_ENABLED="true" only after Eventide activates Vita Clinic + shop listings.');

  let shopEnabled = false;
  let listedProductCount = 0;
  let payoutEligible = false;
  let payoutStatus: string | null = null;
  let shopId: string | null = null;
  let orgId: string | null = null;
  let catalogVersion: string | null = null;
  let acceptJsAvailable = false;

  if (keyConfigured) {
    const shop = await vrFetch<ShopSnapshot>("/shop");
    if (!shop.ok) {
      blockers.push(`GET /shop failed: ${shop.code || shop.error}`);
    } else {
      shopEnabled = Boolean(shop.data.settings?.is_enabled);
      listedProductCount = Array.isArray(shop.data.products) ? shop.data.products.length : 0;
      payoutEligible = Boolean(shop.data.payout?.payout_eligible);
      payoutStatus = shop.data.payout?.status || shop.data.payout?.onboarding_status || null;
      shopId = shop.data.settings?.shop_id || null;
      orgId = shop.data.settings?.org_id || null;
      catalogVersion = shop.data.catalog_version || null;
      if (!shopEnabled) blockers.push("Patient shop is disabled in VitaRelay (settings.is_enabled=false).");
      if (listedProductCount < 1) blockers.push("Patient shop has zero listed products. Add listings + retail prices in Eventide.");
      if (!payoutEligible) {
        blockers.push(
          `Payouts not eligible yet (status: ${payoutStatus || "unknown"}). Complete Routable onboarding so markup can pay out.`,
        );
      }
    }

    const payConfig = await vrFetch<Record<string, unknown>>("/payment-methods/config");
    if (!payConfig.ok) {
      acceptJsAvailable = false;
      blockers.push(
        payConfig.code === "not_vita_clinic"
          ? "Account is not an active Vita Clinic (payment-methods/config → not_vita_clinic). Ask Eventide to activate Vita Clinic for patient_checkout."
          : `Accept.js config failed: ${payConfig.code || payConfig.error}`,
      );
    } else {
      const accept = extractAcceptJsKeys(payConfig.data);
      acceptJsAvailable = Boolean(accept.publicClientKey && accept.apiLoginId);
      if (!acceptJsAvailable) blockers.push("Accept.js keys missing from payment-methods/config.");
    }
  }

  // Accept.js + enabled shop + listed products are required to charge.
  // Payout onboarding can finish later; earnings still accrue per VitaRelay docs.
  const hardReady = featureFlag && keyConfigured && shopEnabled && listedProductCount > 0 && acceptJsAvailable;
  const visibleBlockers = hardReady
    ? blockers.filter((b) => b.includes("Payouts"))
    : blockers.filter((b) => !b.includes("Payouts") || !hardReady);

  return {
    ready: hardReady,
    featureFlag,
    keyConfigured,
    shopEnabled,
    listedProductCount,
    payoutEligible,
    payoutStatus,
    acceptJsAvailable,
    blockers: visibleBlockers,
    shop: { shopId, orgId, catalogVersion },
  };
}

export type CheckoutOpaqueData = {
  dataDescriptor: string;
  dataValue: string;
};

export type CreatePatientCheckoutInput = {
  externalOrderId: string;
  externalPatientId: string;
  email: string;
  phone?: string;
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD — required by VitaClinic /patients */
  dateOfBirth: string;
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postal: string;
    country?: string;
  };
  items: Array<{ sku?: string; product_id?: string; family_key?: string; quantity: number }>;
  shippingMethod?: "ground" | "overnight";
  /**
   * Standard VitaClinic intake answers (POST /intakes).
   * Required for Rx shop items when product intake forms are not enabled.
   * Keys: https://api.vitarelay.com/getting-started/intake-responses
   */
  intakeResponses?: Record<string, unknown>;
  intakeCategory?: "async" | "hormone";
};

/** Submit standard VitaClinic intake (category async|hormone). No email side effects. */
export async function submitPatientCheckoutIntake(input: {
  patientId?: string;
  externalPatientId?: string;
  externalIntakeId?: string;
  category?: "async" | "hormone";
  responses: Record<string, unknown>;
}) {
  if (!patientCheckoutEnabled()) {
    return { ok: false as const, error: "Patient checkout is disabled." };
  }
  if (!input.patientId && !input.externalPatientId) {
    return { ok: false as const, error: "patientId or externalPatientId required." };
  }
  const body: Record<string, unknown> = {
    category: input.category || "async",
    responses: input.responses,
  };
  if (input.patientId) body.patient_id = input.patientId;
  if (input.externalPatientId) body.external_patient_id = input.externalPatientId;
  if (input.externalIntakeId) body.external_intake_id = input.externalIntakeId;

  const intake = await vrFetch<{ id?: string; data?: { id?: string }; warnings?: unknown }>("/intakes", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!intake.ok) {
    return { ok: false as const, status: intake.status, error: intake.error, code: intake.code };
  }
  return {
    ok: true as const,
    intakeId: intake.data.id || intake.data.data?.id || null,
    warnings: intake.data.warnings || null,
  };
}

/**
 * Creates an unpaid VitaClinic order (billing_mode=patient_checkout).
 * Throws unless readiness.ready — never place live checkout while Eventide account is incomplete.
 * Does not send email/notifications.
 */
export async function createPatientCheckoutOrder(input: CreatePatientCheckoutInput) {
  const readiness = await getPatientCheckoutReadiness();
  if (!readiness.ready) {
    return {
      ok: false as const,
      error: `Patient checkout is not ready: ${readiness.blockers.join(" ")}`,
      readiness,
    };
  }

  const state = String(input.shippingAddress.state || "")
    .toUpperCase()
    .slice(0, 2);
  const postal = String(input.shippingAddress.postal || "").replace(/\s+/g, "").slice(0, 10);
  // VitaClinic /patients rejects `country` on address; shipping_address on /orders still takes it.
  const address = {
    line1: input.shippingAddress.line1,
    line2: input.shippingAddress.line2 || undefined,
    city: input.shippingAddress.city,
    state,
    postal_code: postal,
  };
  const country = (input.shippingAddress.country || "US").slice(0, 2).toUpperCase();

  const patientBody = {
    external_patient_id: input.externalPatientId,
    email: input.email,
    phone: input.phone,
    first_name: input.firstName,
    last_name: input.lastName,
    dob: input.dateOfBirth,
    address,
  };

  const patient = await vrFetch<{ id?: string; data?: { id?: string } }>("/patients", {
    method: "POST",
    body: JSON.stringify(patientBody),
  });
  if (!patient.ok) {
    return { ok: false as const, error: `Create patient failed: ${patient.error}`, readiness };
  }
  const patientId = patient.data.id || patient.data.data?.id;

  if (input.intakeResponses) {
    const intake = await submitPatientCheckoutIntake({
      patientId: patientId || undefined,
      externalPatientId: input.externalPatientId,
      externalIntakeId: `${input.externalOrderId}-intake`,
      category: input.intakeCategory || "async",
      responses: input.intakeResponses,
    });
    if (!intake.ok) {
      return { ok: false as const, error: `Create intake failed: ${intake.error}`, readiness };
    }
  }

  const order = await vrFetch<{
    id?: string;
    data?: { id?: string; checkout?: Record<string, unknown>; status?: string };
    checkout?: Record<string, unknown>;
    status?: string;
    total_cents?: number;
  }>("/orders", {
    method: "POST",
    body: JSON.stringify({
      patient_id: patientId,
      external_patient_id: input.externalPatientId,
      external_order_id: input.externalOrderId,
      billing_mode: "patient_checkout",
      shipping_method: input.shippingMethod || "ground",
      shipping_address: {
        name: `${input.firstName} ${input.lastName}`.trim(),
        ...address,
        country,
      },
      items: input.items.map((item) => {
        if (item.family_key) return { family_key: item.family_key, quantity: item.quantity };
        if (item.sku) return { sku: item.sku, quantity: item.quantity };
        return { product_id: item.product_id, quantity: item.quantity };
      }),
    }),
  });

  if (!order.ok) {
    return { ok: false as const, error: `Create order failed: ${order.error}`, readiness };
  }

  const orderId = order.data.id || order.data.data?.id;
  const checkout = order.data.checkout || order.data.data?.checkout || null;

  return {
    ok: true as const,
    orderId,
    patientId,
    checkout,
    status: order.data.status || order.data.data?.status || "awaiting_payment",
    totalCents: order.data.total_cents,
    readiness,
  };
}

/** Charge an unpaid patient_checkout order with Accept.js opaque nonce. No email side effects. */
export async function payPatientCheckoutOrder(orderId: string, opaque: CheckoutOpaqueData, saveCard = false) {
  const readiness = await getPatientCheckoutReadiness();
  if (!readiness.ready) {
    return { ok: false as const, error: `Patient checkout is not ready: ${readiness.blockers.join(" ")}` };
  }

  const paid = await vrFetch<{
    paid?: boolean;
    order_id?: string;
    transaction_id?: string | null;
    payment_status?: string;
    dry_run?: boolean;
  }>(`/orders/${orderId}/pay`, {
    method: "POST",
    body: JSON.stringify({
      opaque_data: {
        dataDescriptor: opaque.dataDescriptor,
        dataValue: opaque.dataValue,
      },
      save_card: saveCard,
    }),
  });

  if (!paid.ok) {
    return { ok: false as const, status: paid.status, error: paid.error, code: paid.code };
  }

  return {
    ok: true as const,
    paid: Boolean(paid.data.paid),
    orderId: paid.data.order_id || orderId,
    transactionId: paid.data.transaction_id || null,
    paymentStatus: paid.data.payment_status || null,
    dryRun: Boolean(paid.data.dry_run),
  };
}
