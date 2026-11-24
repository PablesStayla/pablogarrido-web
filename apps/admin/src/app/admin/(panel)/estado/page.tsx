import type { Metadata } from "next";
import Link from "next/link";
import { ServiceIntegrationsPanel } from "@/components/admin/service-integrations-panel";
import { ServiceLatencyChart } from "@/components/admin/service-latency-chart";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { requireAdminPage } from "@/lib/admin-session";
import { adminSystemDiagnostics, type TableCountStat } from "@/lib/data";
import {
  buildServiceStatus,
  type HealthLevel,
  type ServiceStatusModel,
  type SubsystemHealth,
} from "@/lib/service-status";

export const metadata: Metadata = {
  title: "Estado del servicio",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const HEALTH_STYLE: Record<
  HealthLevel,
  { icon: string; textClass: string; barClass: string; borderClass: string }
> = {
  operational: {
    icon: icons.check,
    textClass: "text-accent",
    barClass: "bg-accent",
    borderClass: "border-line",
  },
  degraded: {
    icon: icons.clock,
    textClass: "text-ink",
    barClass: "bg-muted",
    borderClass: "border-line",
  },
  outage: {
    icon: icons.alertCircle,
    textClass: "text-signal",
    barClass: "bg-signal",
    borderClass: "border-signal/50",
  },
};

function OverallStatusBanner({ status }: { status: ServiceStatusModel }) {
  const tone = HEALTH_STYLE[status.overall];
  const latencyText =
    status.latencySummary.currentMs === null
      ? "Sin respuesta"
      : `${status.latencySummary.currentMs} ms`;

  const metrics = [
    { label: "Disponibilidad 24 h", value: `${status.uptimePct24h} %` },
    { label: "Latencia en vivo", value: latencyText },
    {
      label: "Integraciones activas",
      value: `${status.activeIntegrations} / ${status.totalIntegrations}`,
    },
    { label: "Registros totales", value: status.totalRows.toLocaleString("es-CL") },
  ];

  return (
    <section
      aria-labelledby="overall-service-status"
      className={`mb-8 border bg-bg p-6 ${tone.borderClass}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex size-9 shrink-0 items-center justify-center border border-line bg-surface ${tone.textClass}`}
          >
            <Icon path={tone.icon} className="size-4" />
          </span>
          <div>
            <h2 id="overall-service-status" className="font-serif text-2xl">
              {status.overallLabel}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">{status.overallSummary}</p>
          </div>
        </div>
        <p className="text-xs text-muted tabular-nums">Última sonda: {status.checkedAtLabel}</p>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label}>
            <dt className="text-xs text-muted">{metric.label}</dt>
            <dd className="mt-1 font-serif text-2xl tabular-nums">{metric.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SubsystemCard({ item }: { item: SubsystemHealth }) {
  const tone = HEALTH_STYLE[item.status];
  return (
    <article className="flex flex-col justify-between border border-line bg-bg p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-medium text-ink">{item.name}</h3>
          <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs ${tone.textClass}`}>
            <Icon path={tone.icon} className="size-3.5" />
            {item.statusLabel}
          </span>
        </div>

        <p className="mt-3 font-serif text-2xl tabular-nums">{item.metric}</p>
        <p className="mt-1 text-xs text-muted">{item.detail}</p>

        <div
          className="mt-4 h-1.5 w-full bg-surface"
          role="progressbar"
          aria-label={`Salud de ${item.name}`}
          aria-valuenow={item.scorePct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className={`h-full ${tone.barClass}`} style={{ width: `${item.scorePct}%` }} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-muted tabular-nums">
        <span>Índice operativo: {item.scorePct} %</span>
        <Link href={item.href} className="text-accent hover:underline">
          Gestionar →
        </Link>
      </div>
    </article>
  );
}

function SubsystemsGrid({ subsystems }: { subsystems: SubsystemHealth[] }) {
  return (
    <section className="mb-10" aria-labelledby="subsystems-health-title">
      <h2 id="subsystems-health-title" className="mb-4 font-serif text-xl">
        Indicadores de salud por subsistema
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {subsystems.map((item) => (
          <SubsystemCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

function TableCapacitySection({ tables }: { tables: TableCountStat[] }) {
  if (tables.length === 0) return null;
  const maxRows = Math.max(1, ...tables.map((row) => row.count ?? 0));

  return (
    <section aria-labelledby="service-tables-title">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="service-tables-title" className="font-serif text-xl">
          Distribución de almacenamiento en PostgreSQL
        </h2>
        <span className="text-xs text-muted tabular-nums">{tables.length} tablas activas</span>
      </div>
      <div className="divide-y divide-line border border-line bg-bg">
        {tables.map((row) => {
          const countValue = row.count ?? 0;
          const pct = Math.max(countValue > 0 ? 3 : 0, Math.round((countValue / maxRows) * 100));
          return (
            <div
              key={row.key}
              className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-[1fr_10rem_5rem] sm:items-center sm:gap-4"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-ink">{row.label}</p>
                <p className="text-[11px] text-muted">{row.key}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 flex-1 bg-surface" aria-hidden="true">
                  <div className="h-full bg-accent/80" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-12 text-right font-mono text-xs tabular-nums">
                  {row.count === null ? "—" : row.count.toLocaleString("es-CL")}
                </span>
              </div>
              <div className="text-right">
                {row.href ? (
                  <Link href={row.href} className="text-xs text-accent hover:underline">
                    Abrir →
                  </Link>
                ) : (
                  <span className="text-xs text-muted">Interna</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default async function AdminServiceStatusPage() {
  await requireAdminPage();
  const diag = await adminSystemDiagnostics();
  const status = buildServiceStatus(diag);

  return (
    <>
      <PageHeader
        title="Estado del servicio"
        description="Salud en vivo de PostgreSQL, integraciones y perfil de latencia de las últimas 24 horas a partir del diagnóstico del Centro del sistema."
      >
        <Link
          href="/admin/sistema"
          className="inline-flex min-h-11 items-center gap-2 border border-line bg-bg px-4 text-xs whitespace-nowrap text-ink transition-colors hover:border-accent hover:text-accent"
        >
          <Icon path={icons.server} className="size-3.5" />
          Centro del sistema →
        </Link>
      </PageHeader>

      <OverallStatusBanner status={status} />

      <section className="mb-10" aria-labelledby="latency-history-title">
        <h2 id="latency-history-title" className="sr-only">
          Historial de latencia de 24 horas
        </h2>
        <ServiceLatencyChart points={status.latencyHistory} summary={status.latencySummary} />
      </section>

      <SubsystemsGrid subsystems={status.subsystems} />
      <ServiceIntegrationsPanel items={diag.integrations} />
      <TableCapacitySection tables={diag.tables} />
    </>
  );
}
