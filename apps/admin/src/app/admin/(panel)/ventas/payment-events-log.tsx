import { formatChileDateTime } from "@/lib/chile-time";
import type { PaymentEventRow } from "@/lib/data";

/** Bitácora desplegable de los últimos webhooks de Mercado Pago. */
export function PaymentEventsLog({ events }: { events: PaymentEventRow[] }) {
  return (
    <details className="mt-10 border border-line bg-bg">
      <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
        Bitácora de webhooks de Mercado Pago ({events.length})
      </summary>
      <div className="border-t border-line">
        {events.length === 0 ? (
          <p className="p-5 text-sm text-muted">Aún no se han recibido eventos de webhook.</p>
        ) : (
          <ul className="divide-y divide-line">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-medium text-ink">
                    {ev.topic} · Pago {ev.mpPaymentId ?? "—"}
                  </p>
                  <p className="text-muted">
                    Firma: {ev.signatureValid ? "válida" : "inválida"} · Estado:{" "}
                    {ev.processed ? "procesado" : "pendiente/error"}
                    {ev.error ? ` · ${ev.error}` : ""}
                  </p>
                </div>
                <span className="text-muted">{formatChileDateTime(ev.receivedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
