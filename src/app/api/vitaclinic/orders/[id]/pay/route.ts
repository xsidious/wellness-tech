import { NextResponse } from "next/server";
import { z } from "zod";
import { payPatientCheckoutOrder } from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

const schema = z.object({
  opaqueData: z.object({
    dataDescriptor: z.string().min(1),
    dataValue: z.string().min(1),
  }),
  saveCard: z.boolean().optional(),
});

type Params = { params: Promise<{ id: string }> };

/** Charge a VitaClinic patient_checkout order with Accept.js opaque data. */
export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid payment payload." }, { status: 400 });
  }

  const result = await payPatientCheckoutOrder(id, parsed.data.opaqueData, parsed.data.saveCard === true);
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
