import { NextResponse } from "next/server";
import { z } from "zod";
import { createPatientCheckoutOrder } from "@/lib/vitaclinic-checkout";

export const dynamic = "force-dynamic";

const schema = z.object({
  externalOrderId: z.string().min(1),
  externalPatientId: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  shippingAddress: z.object({
    line1: z.string().min(1),
    line2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().min(2),
    postal: z.string().min(3),
    country: z.string().optional(),
  }),
  items: z
    .array(
      z.object({
        sku: z.string().optional(),
        product_id: z.string().optional(),
        family_key: z.string().optional(),
        quantity: z.number().int().min(1).max(50),
      }),
    )
    .min(1),
  shippingMethod: z.enum(["ground", "overnight"]).optional(),
});

/** Create unpaid VitaClinic patient_checkout order. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid checkout payload." }, { status: 400 });
  }

  const result = await createPatientCheckoutOrder(parsed.data);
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
