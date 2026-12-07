"use client";

import { useEffect, useState } from "react";

declare global {
  interface Window {
    Accept?: {
      dispatchData: (
        secureData: unknown,
        callback: (response: {
          messages?: { resultCode?: string; message?: Array<{ code?: string; text?: string }> };
          opaqueData?: { dataDescriptor: string; dataValue: string };
        }) => void,
      ) => void;
    };
  }
}

type Config = {
  apiLoginId: string;
  publicClientKey: string;
  acceptJsUrl: string;
};

type Props = {
  orderId: string;
  onPaid?: (result: { transactionId: string | null; paymentStatus: string | null }) => void;
};

export function VitaClinicAcceptPay({ orderId, onPaid }: Props) {
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [expMonth, setExpMonth] = useState("");
  const [expYear, setExpYear] = useState("");
  const [cvv, setCvv] = useState("");

  useEffect(() => {
    void fetch("/api/vitaclinic/payment-config")
      .then(async (res) => {
        const data = (await res.json()) as Config & { ok?: boolean; error?: string; acceptJsUrl?: string };
        if (!res.ok || data.ok === false) throw new Error(data.error || "Accept.js config unavailable.");
        setConfig({
          apiLoginId: data.apiLoginId,
          publicClientKey: data.publicClientKey,
          acceptJsUrl: data.acceptJsUrl || "https://js.authorize.net/v1/Accept.js",
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Config failed."));
  }, []);

  useEffect(() => {
    if (!config?.acceptJsUrl) return;
    if (document.querySelector(`script[data-vitaclinic-accept="1"]`)) return;
    const script = document.createElement("script");
    script.src = config.acceptJsUrl;
    script.async = true;
    script.dataset.vitaclinicAccept = "1";
    document.body.appendChild(script);
  }, [config?.acceptJsUrl]);

  async function pay() {
    if (!config) return;
    setBusy(true);
    setError("");
    try {
      if (!window.Accept) throw new Error("Accept.js is still loading. Try again in a moment.");
      const opaque = await new Promise<{ dataDescriptor: string; dataValue: string }>((resolve, reject) => {
        window.Accept!.dispatchData(
          {
            authData: {
              clientKey: config.publicClientKey,
              apiLoginID: config.apiLoginId,
            },
            cardData: {
              cardNumber: cardNumber.replace(/\s+/g, ""),
              month: expMonth.padStart(2, "0"),
              year: expYear.length === 2 ? `20${expYear}` : expYear,
              cardCode: cvv,
            },
          },
          (response) => {
            if (response.opaqueData?.dataDescriptor && response.opaqueData.dataValue) {
              resolve(response.opaqueData);
              return;
            }
            const msg =
              response.messages?.message?.map((m) => m.text).filter(Boolean).join(" ") ||
              "Card tokenization failed.";
            reject(new Error(msg));
          },
        );
      });

      const res = await fetch(`/api/vitaclinic/orders/${encodeURIComponent(orderId)}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opaqueData: opaque }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        transactionId?: string | null;
        paymentStatus?: string | null;
      };
      if (!res.ok || !data.ok) throw new Error(data.error || "Payment failed.");
      onPaid?.({ transactionId: data.transactionId ?? null, paymentStatus: data.paymentStatus ?? null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!config && !error) {
    return <p className="text-sm text-stone-600">Loading Accept.js…</p>;
  }

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
      <p className="text-sm font-medium text-stone-900">VitaClinic Accept.js pay</p>
      <p className="text-xs text-stone-500">Order {orderId}</p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-stone-600 sm:col-span-2">
          Card number
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            value={cardNumber}
            onChange={(e) => setCardNumber(e.target.value)}
            inputMode="numeric"
            autoComplete="cc-number"
          />
        </label>
        <label className="text-xs text-stone-600">
          Exp month
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            value={expMonth}
            onChange={(e) => setExpMonth(e.target.value)}
            placeholder="MM"
            inputMode="numeric"
          />
        </label>
        <label className="text-xs text-stone-600">
          Exp year
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            value={expYear}
            onChange={(e) => setExpYear(e.target.value)}
            placeholder="YYYY"
            inputMode="numeric"
          />
        </label>
        <label className="text-xs text-stone-600">
          CVV
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            value={cvv}
            onChange={(e) => setCvv(e.target.value)}
            inputMode="numeric"
            autoComplete="cc-csc"
          />
        </label>
      </div>
      <button
        type="button"
        disabled={busy || !config}
        onClick={() => void pay()}
        className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {busy ? "Processing…" : "Pay with Accept.js"}
      </button>
    </div>
  );
}
