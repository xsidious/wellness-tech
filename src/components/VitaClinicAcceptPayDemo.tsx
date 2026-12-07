"use client";

import { useState } from "react";
import { VitaClinicAcceptPay } from "@/components/VitaClinicAcceptPay";

export function VitaClinicAcceptPayDemo() {
  const [orderId, setOrderId] = useState("");
  const [activeId, setActiveId] = useState("");
  const [result, setResult] = useState("");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-stone-600">
          Unpaid VitaClinic order id
          <input
            className="mt-1 block w-72 rounded-lg border border-stone-300 px-3 py-2 text-sm"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder="order uuid from POST /api/vitaclinic/orders"
          />
        </label>
        <button
          type="button"
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          onClick={() => {
            setActiveId(orderId.trim());
            setResult("");
          }}
          disabled={!orderId.trim()}
        >
          Load pay form
        </button>
      </div>
      {result ? <p className="text-sm text-emerald-800">{result}</p> : null}
      {activeId ? (
        <VitaClinicAcceptPay
          orderId={activeId}
          onPaid={(paid) =>
            setResult(
              `Paid. status=${paid.paymentStatus || "—"} · txn=${paid.transactionId || "—"}`,
            )
          }
        />
      ) : null}
    </div>
  );
}
