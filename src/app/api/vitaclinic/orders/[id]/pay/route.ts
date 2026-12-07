import { NextResponse } from "next/server";
import { payPatientCheckoutOrder } from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** Charge a VitaClinic patient_checkout order with Accept.js opaque data. */
export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const orderId = String(id || "").trim();
  if (!orderId) {
    return NextResponse.json({ ok: false, error: "Order id required." }, { status: 400 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const opaque =
    body?.opaqueData && typeof body.opaqueData === "object"
      ? (body.opaqueData as Record<string, unknown>)
      : null;
  const dataDescriptor = typeof opaque?.dataDescriptor === "string" ? opaque.dataDescriptor.trim() : "";
  const dataValue = typeof opaque?.dataValue === "string" ? opaque.dataValue.trim() : "";
  const saveCard = body?.saveCard === true;

  if (!dataDescriptor || !dataValue) {
    return NextResponse.json({ ok: false, error: "Invalid payment payload." }, { status: 400 });
  }

  const result = await payPatientCheckoutOrder(orderId, { dataDescriptor, dataValue }, saveCard);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, code: "code" in result ? result.code : undefined },
      { status: result.status && result.status >= 400 ? result.status : 402 },
    );
  }

  return NextResponse.json({
    ok: true,
    paid: result.paid,
    orderId: result.orderId,
    transactionId: result.transactionId,
    paymentStatus: result.paymentStatus,
    dryRun: result.dryRun,
  });
}
