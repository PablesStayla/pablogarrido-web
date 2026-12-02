import { number } from "@/components/admin/analytics/analytics-format";
import { formatChileDayLabel } from "@/lib/analytics/date-range";
import type { Ranking } from "@/lib/analytics/report";

/** Paneles de la página de analítica: ranking tabular y avisos de medición. */

export function RankingPanel({
  title,
  rows,
  empty = "Todavía no hay datos para este período.",
}: {
  title: string;
  rows: Ranking;
  empty?: string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="min-w-0 border border-line bg-bg p-5">
      <h2 className="font-serif text-xl">{title}</h2>
      {rows.length ? (
        <table className="mt-4 w-full text-left text-xs">
          <caption className="sr-only">{title}: etiqueta y número de eventos</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Categoría</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th scope="row" className="max-w-52 py-3 pr-3 font-normal">
                  <span className="block break-words">{row.label}</span>
                  <span aria-hidden="true" className="mt-2 block h-1 bg-accent/15">
                    <span
                      className="block h-1 bg-accent"
                      style={{ width: `${(row.value / max) * 100}%` }}
                    />
                  </span>
                </th>
                <td className="w-12 text-right tabular-nums">{number(row.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-5 text-xs leading-relaxed text-muted">{empty}</p>
      )}
    </section>
  );
}

export function AnalyticsBanners({
  from,
  to,
  days,
  hasViews,
}: {
  from: string;
  to: string;
  days: number;
  hasViews: boolean;
}) {
  const daysLabel = days === 1 ? "día" : "días";
  return (
    <>
      <p className="mt-5 border border-line bg-bg p-4 text-xs leading-relaxed text-muted">
        Medición anónima y sin cookies: no hay banner porque no hay consentimiento que pedir — no
        identificamos personas. El servidor calcula un hash diario rotatorio (IP + navegador) que se
        descarta; ni la IP ni el User-Agent se almacenan. Se excluyen administradores autenticados,
        bots conocidos y localhost (salvo prueba explícita). Período seleccionado:{" "}
        {formatChileDayLabel(from)} – {formatChileDayLabel(to)} ({days} {daysLabel}); fechas del
        gráfico en America/Santiago. Los bloqueadores reducen la cobertura.
      </p>
      {process.env.ANALYTICS_DISABLED === "true" ? (
        <p role="status" className="mt-4 border border-accent p-4 text-sm">
          La recogida de analítica está desactivada mediante ANALYTICS_DISABLED.
        </p>
      ) : null}
      {!hasViews ? (
        <div role="status" className="mt-6 border border-line bg-bg p-6">
          <h2 className="font-serif text-xl">Listo para recibir visitas reales</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Todavía no hay páginas vistas registradas en este período. No se han añadido datos de
            demostración. En localhost el seguimiento está excluido por defecto; empieza a medir al
            publicar y recibir las primeras visitas.
          </p>
        </div>
      ) : null}
    </>
  );
}
