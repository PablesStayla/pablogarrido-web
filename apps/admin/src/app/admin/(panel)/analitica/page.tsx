import type { Metadata } from "next";
import {
  actionNames,
  buildAnalyticsMetrics,
  labelSectionRow,
  number,
} from "@/components/admin/analytics/analytics-format";
import { AnalyticsBanners, RankingPanel } from "@/components/admin/analytics/analytics-panels";
import { AnalyticsDateRangePicker } from "@/components/admin/analytics-date-range";
import { AssistantObservabilityPanel } from "@/components/admin/assistant-observability-panel";
import { VisitsChart } from "@/components/admin/visits-chart";
import { requireAdminPage } from "@/lib/admin-session";
import { resolveAnalyticsDateWindow } from "@/lib/analytics/date-range";
import { getAnalyticsReport } from "@/lib/analytics/report";
import { chileDay } from "@/lib/chile-time";
import { getProjects } from "@/lib/data";
import { ANALYTICS_RETENTION_DAYS } from "@/lib/purge-analytics";

export const metadata: Metadata = { title: "Analítica", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; days?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const now = Date.now();
  const window = resolveAnalyticsDateWindow(params, now);
  const todayChile = chileDay(now);
  const [report, projects] = await Promise.all([
    getAnalyticsReport({ start: window.start, end: window.end }, now),
    getProjects(),
  ]);
  const actions = (name: string) => report.actions.find((item) => item.label === name)?.value ?? 0;
  const metrics = buildAnalyticsMetrics(report);
  const sectionRows = report.sections.map((item) => ({
    ...item,
    label: labelSectionRow(item.label, projects),
  }));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs tracking-widest text-accent uppercase">Audiencia y oportunidades</p>
          <h1 className="mt-2 font-serif text-3xl">Analítica</h1>
          <p className="mt-2 text-sm text-muted">
            Qué atrae interés y qué lleva al contacto profesional.
          </p>
        </div>
        <AnalyticsDateRangePicker
          initialFrom={window.from}
          initialTo={window.to}
          maxDate={todayChile}
          isCustom={window.isCustom}
        />
      </div>
      <AnalyticsBanners
        from={window.from}
        to={window.to}
        days={window.days}
        hasViews={Boolean(report.current.views)}
      />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <section key={metric.title} className="border border-line bg-bg p-5">
            <h2 className="text-xs text-muted">{metric.title}</h2>
            <p className="mt-3 font-serif text-3xl text-accent tabular-nums">{metric.value}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">{metric.detail}</p>
          </section>
        ))}
      </div>
      <section className="mt-6 border border-line bg-bg p-5">
        <h2 className="font-serif text-xl">Evolución de visitas</h2>
        <p className="mt-2 text-xs text-muted">
          Páginas vistas y visitantes únicos por día (America/Santiago). El primer y el último día
          pueden ser parciales; los valores exactos están en la tabla desplegable.
        </p>
        <VisitsChart daily={report.daily} />
        <details className="mt-4 text-xs">
          <summary className="cursor-pointer text-accent">Ver valores por fecha</summary>
          <table className="mt-3 w-full text-left">
            <thead>
              <tr>
                <th scope="col">Fecha (Chile)</th>
                <th scope="col">Páginas vistas</th>
                <th scope="col">Visitantes únicos</th>
              </tr>
            </thead>
            <tbody>
              {report.daily.map((item) => (
                <tr key={item.label}>
                  <td className="py-1">{item.label}</td>
                  <td>{number(item.views)}</td>
                  <td>{number(item.visitors)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
      <section className="mt-6 border border-line bg-bg p-5">
        <h2 className="font-serif text-xl">Embudo profesional</h2>
        <p className="mt-2 text-xs text-muted">
          Sesiones anónimas por etapa; cada sesión se cuenta como máximo una vez por etapa.
        </p>
        <ol className="mt-4 space-y-3">
          {report.funnel.map((step) => (
            <li key={step.label}>
              <div className="flex items-baseline justify-between gap-4 text-xs">
                <span>{step.label}</span>
                <span className="tabular-nums text-muted">
                  {number(step.sessions)}
                  {step.pctOfFirst === null ? "" : ` · ${number(step.pctOfFirst)} %`}
                </span>
              </div>
              <div className="mt-1 h-2 bg-accent/10" aria-hidden="true">
                <div className="h-2 bg-accent" style={{ width: `${step.pctOfFirst ?? 0}%` }} />
              </div>
            </li>
          ))}
        </ol>
      </section>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {["cv_download", "email_click", "contact_success"].map((name) => (
          <section key={name} className="border border-line bg-bg p-5">
            <h2 className="text-xs text-muted">{actionNames[name]}</h2>
            <p className="mt-2 font-serif text-3xl text-accent">{number(actions(name))}</p>
          </section>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <RankingPanel title="Páginas más vistas" rows={report.pages} />
        <RankingPanel title="Procedencia del tráfico · páginas vistas" rows={report.sources} />
        <RankingPanel title="Secciones y proyectos explorados · eventos" rows={sectionRows} />
        <RankingPanel
          title="Acciones registradas"
          rows={report.actions.map((item) => ({
            ...item,
            label: actionNames[item.label] ?? item.label,
          }))}
        />
        <RankingPanel title="Dispositivos · páginas vistas" rows={report.devices} />
        <RankingPanel title="Navegadores · páginas vistas" rows={report.browsers} />
        <RankingPanel
          title="País aproximado · páginas vistas"
          rows={report.countries}
          empty="Disponible al desplegar en Vercel con geolocalización de la plataforma."
        />
        <RankingPanel
          title="Canales de llegada · páginas vistas"
          rows={report.channels}
          empty="Sin datos de procedencia en este período."
        />
        <RankingPanel
          title="Páginas de entrada · sesiones"
          rows={report.entries}
          empty="Sin sesiones en este período."
        />
        <RankingPanel
          title="Páginas de salida · sesiones"
          rows={report.exits}
          empty="Sin sesiones en este período."
        />
      </div>
      <section className="mt-6 border border-line bg-bg p-5">
        <h2 className="font-serif text-xl">UTM por reclutador</h2>
        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted">
          Un enlace por persona o empresa:{" "}
          <code>/?utm_source=linkedin&utm_campaign=empresa-reclutador</code>. Tasa = sesiones que
          descargan el CV, hacen clic en el correo o envían el formulario.
        </p>
        {report.campaigns.length ? (
          <table className="mt-4 w-full text-left text-xs">
            <caption className="sr-only">
              Campañas UTM: vistas, sesiones, conversiones y tasa por campaña
            </caption>
            <thead>
              <tr className="text-muted">
                <th scope="col" className="py-2 pr-3 font-normal">
                  Campaña
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Vistas
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Sesiones
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Conversiones
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Tasa
                </th>
              </tr>
            </thead>
            <tbody>
              {report.campaigns.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <th scope="row" className="max-w-52 py-2 pr-3 font-normal">
                    <span className="break-words">{row.label}</span>
                  </th>
                  <td className="py-2 pr-3 text-right tabular-nums">{number(row.value)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{number(row.sessions)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{number(row.conversions)}</td>
                  <td className="py-2 text-right tabular-nums">
                    {row.rate === null ? "—" : `${number(row.rate)} %`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-4 text-xs leading-relaxed text-muted">
            Todavía no hay visitas con <code>utm_campaign</code> en este período.
          </p>
        )}
      </section>
      <section className="mt-6 border border-line bg-bg p-5">
        <h2 className="font-serif text-xl">Profundidad de scroll por página</h2>
        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted">
          Sesiones que alcanzan cada umbral de desplazamiento en cada página. Es el mapa de calor
          disponible sin registrar puntero ni coordenadas.
        </p>
        {report.scrollmap.length ? (
          <table className="mt-4 w-full text-left text-xs">
            <caption className="sr-only">
              Sesiones que alcanzan cada umbral de scroll por página
            </caption>
            <thead>
              <tr className="text-muted">
                <th scope="col" className="py-2 pr-3 font-normal">
                  Página
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Vistas
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  ≥ 25 %
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  ≥ 50 %
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  ≥ 75 %
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  ≥ 100 %
                </th>
              </tr>
            </thead>
            <tbody>
              {report.scrollmap.map((row) => (
                <tr key={row.path} className="border-t border-line">
                  <th scope="row" className="max-w-52 py-2 pr-3 font-normal">
                    <span className="break-words">{row.path}</span>
                  </th>
                  <td className="py-2 pr-3 text-right tabular-nums">{number(row.views)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{number(row.s25)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{number(row.s50)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{number(row.s75)}</td>
                  <td className="py-2 text-right tabular-nums">{number(row.s100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-4 text-xs leading-relaxed text-muted">
            Todavía no hay páginas con scroll registrado en este período.
          </p>
        )}
      </section>
      <section className="mt-6 border border-line bg-bg p-5">
        <h2 className="font-serif text-xl">Rendimiento y errores</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Percentil 75 de mediciones reales de navegación de documento recibidas, no una puntuación
          Lighthouse. Cada métrica tiene cobertura distinta según navegador e interacción.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {report.vitals.map((metric) => (
            <div key={metric.label} className="border border-line p-4">
              <h3 className="text-xs text-muted">{metric.label} · p75</h3>
              <p className="mt-2 font-serif text-2xl">
                {metric.p75 === null
                  ? "—"
                  : metric.label === "CLS"
                    ? metric.p75.toFixed(3)
                    : `${number(metric.p75)} ms`}
              </p>
              <p className="mt-1 text-[10px] text-muted">
                {metric.samples} muestras
                {metric.samples < 20 ? " · muestra insuficiente para conclusiones" : ""}
              </p>
            </div>
          ))}
          <div className="border border-line p-4">
            <h3 className="text-xs text-muted">Errores del navegador</h3>
            <p className="mt-2 font-serif text-2xl">{report.errors}</p>
            <p className="mt-1 text-[10px] text-muted">
              Solo categoría; no se guardan mensajes ni datos sensibles.
            </p>
          </div>
        </div>
        {report.vitalSampleCapped ? (
          <p className="mt-4 text-xs text-muted">
            Cálculo limitado a las 10.000 mediciones más recientes del período.
          </p>
        ) : null}
      </section>
      <AssistantObservabilityPanel data={report.assistant} />
      <p className="mt-6 text-xs leading-relaxed text-muted">
        El identificador diario es un hash rotatorio: no nombra personas ni las sigue entre días.
        Las sesiones expiran tras 30 minutos de inactividad y se separan por pestaña; retención de{" "}
        {ANALYTICS_RETENTION_DAYS} días. Un clic en correo no prueba el envío del mensaje y la
        descarga del CV no prueba su lectura. Actualiza esta página para consultar nuevos datos.
      </p>
    </>
  );
}
