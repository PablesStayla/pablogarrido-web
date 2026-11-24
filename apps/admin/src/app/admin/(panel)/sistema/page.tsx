import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import {
  purgeExpiredRateLimits,
  revalidateAllWebTags,
  revokeAllAdminSessions,
  triggerAnalyticsPurge,
  triggerAssistantReindex,
} from "@/lib/actions/operations";
import { requireAdminPage } from "@/lib/admin-session";
import { adminSystemDiagnostics, type IntegrationStatus, type TableCountStat } from "@/lib/data";

export const metadata: Metadata = {
  title: "Centro del sistema",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

function HealthStrip({
  dbOk,
  latencyMs,
  chunks,
  analytics,
  rateLimits,
}: {
  dbOk: boolean;
  latencyMs: number | null;
  chunks: number;
  analytics: number;
  rateLimits: number;
}) {
  const latencyLabel = dbOk && latencyMs !== null ? `${latencyMs} ms` : "Sin conexión";
  return (
    <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Base de datos</p>
        <p className={`mt-2 font-serif text-2xl ${dbOk ? "text-accent" : "text-signal"}`}>
          {dbOk ? "Operativa" : "Caída"}
        </p>
        <p className="mt-1 text-xs text-muted">Latencia: {latencyLabel}</p>
      </div>
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Corpus RAG</p>
        <p className="mt-2 font-serif text-2xl">{chunks}</p>
        <p className="mt-1 text-xs text-muted">fragmentos indexados</p>
      </div>
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Analítica almacenada</p>
        <p className="mt-2 font-serif text-2xl">{analytics}</p>
        <p className="mt-1 text-xs text-muted">retención automática: 90 días</p>
      </div>
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Ventanas rate-limit</p>
        <p className="mt-2 font-serif text-2xl">{rateLimits}</p>
        <p className="mt-1 text-xs text-muted">registros en PostgreSQL</p>
      </div>
    </div>
  );
}

function OperationsActions() {
  return (
    <section className="mb-10" aria-labelledby="ops-actions-title">
      <h2 id="ops-actions-title" className="mb-4 font-serif text-xl">
        Acciones operativas en 1 clic
      </h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <article className="flex flex-col justify-between border border-line bg-bg p-5">
          <div>
            <h3 className="font-medium">Invalidar caché pública</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Expira todas las etiquetas del sitio web (ajustes, proyectos, CV y cursos) vía webhook
              HMAC.
            </p>
          </div>
          <form action={revalidateAllWebTags} className="mt-4">
            <input type="hidden" name="from" value="/admin/sistema" />
            <SubmitButton variant="ghost">Invalidar toda la caché</SubmitButton>
          </form>
        </article>

        <article className="flex flex-col justify-between border border-line bg-bg p-5">
          <div>
            <h3 className="font-medium">Reindexar asistente IA (RAG)</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Regenera embeddings del contenido publicado en la base de datos y actualiza
              assistant_chunks.
            </p>
          </div>
          <form action={triggerAssistantReindex} className="mt-4">
            <SubmitButton variant="ghost">Reindexar corpus ahora</SubmitButton>
          </form>
        </article>

        <article className="flex flex-col justify-between border border-line bg-bg p-5">
          <div>
            <h3 className="font-medium">Purgar analítica antigua</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Borra eventos anónimos con más de 90 días para mantener los índices compactos.
            </p>
          </div>
          <form action={triggerAnalyticsPurge} className="mt-4">
            <SubmitButton variant="ghost">Purgar eventos &gt; 90 días</SubmitButton>
          </form>
        </article>

        <article className="flex flex-col justify-between border border-line bg-bg p-5">
          <div>
            <h3 className="font-medium">Limpiar ventanas rate-limit</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Elimina contadores expirados (&gt; 24 h) de protección anti-spam y login en
              PostgreSQL.
            </p>
          </div>
          <form action={purgeExpiredRateLimits} className="mt-4">
            <SubmitButton variant="ghost">Limpiar rate-limits</SubmitButton>
          </form>
        </article>

        <article className="flex flex-col justify-between border border-signal/40 bg-bg p-5 md:col-span-2">
          <div>
            <h3 className="font-medium">Cerrar sesiones en otros dispositivos</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Incrementa la época de sesión de tu usuario e invalida inmediatamente cualquier otro
              navegador donde hayas iniciado sesión. Tu sesión actual permanece abierta.
            </p>
          </div>
          <form action={revokeAllAdminSessions} className="mt-4">
            <input type="hidden" name="from" value="/admin/sistema" />
            <ConfirmButton message="¿Cerrar sesión en todos los demás dispositivos?">
              Revocar otras sesiones
            </ConfirmButton>
          </form>
        </article>
      </div>
    </section>
  );
}

function ExportCenter() {
  const exports = [
    { label: "Contenido completo (JSON)", href: "/admin/exportar" },
    { label: "Ventas (CSV)", href: "/admin/exportar/csv?entity=sales" },
    { label: "Mensajes (CSV)", href: "/admin/exportar/csv?entity=messages" },
    { label: "Proyectos (CSV)", href: "/admin/exportar/csv?entity=projects" },
    { label: "Auditoría (CSV)", href: "/admin/exportar/csv?entity=audit" },
  ];
  return (
    <section className="mb-10" aria-labelledby="ops-exports-title">
      <h2 id="ops-exports-title" className="mb-4 font-serif text-xl">
        Centro de exportación
      </h2>
      <div className="flex flex-wrap gap-2">
        {exports.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="inline-flex min-h-11 items-center gap-2 border border-line bg-bg px-4 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Icon path={icons.download} className="size-3.5" />
            {item.label}
          </a>
        ))}
      </div>
    </section>
  );
}

function IntegrationsGrid({ items }: { items: IntegrationStatus[] }) {
  return (
    <section className="mb-10" aria-labelledby="ops-integrations-title">
      <h2 id="ops-integrations-title" className="mb-4 font-serif text-xl">
        Estado de integraciones
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-4 border border-line bg-bg p-4"
          >
            <div>
              <p className="text-sm font-medium">{item.label}</p>
              <p className="mt-1 text-xs text-muted">{item.detail}</p>
            </div>
            <span
              className={`shrink-0 border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${
                item.configured ? "border-accent/50 text-accent" : "border-line text-muted"
              }`}
            >
              {item.configured ? "Activo" : "Pendiente"}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function TableVolumes({ tables }: { tables: TableCountStat[] }) {
  if (tables.length === 0) return null;
  return (
    <section aria-labelledby="ops-tables-title">
      <h2 id="ops-tables-title" className="mb-4 font-serif text-xl">
        Volumen de tablas en PostgreSQL
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tables.map((row) => (
          <div
            key={row.key}
            className="flex items-center justify-between gap-3 border border-line bg-bg px-4 py-3"
          >
            <div>
              <p className="text-sm">{row.label}</p>
              <p className="text-[11px] text-muted">{row.key}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-serif text-xl">
                {row.count === null ? "—" : String(row.count)}
              </span>
              {row.href ? (
                <Link href={row.href} className="text-xs text-accent hover:underline">
                  Abrir →
                </Link>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function AdminSystemPage() {
  await requireAdminPage();
  const diag = await adminSystemDiagnostics();

  return (
    <>
      <PageHeader
        title="Centro del sistema"
        description="Diagnóstico en vivo de base de datos, integraciones configuradas, exportaciones y acciones de mantenimiento."
      >
        <Link
          href="/admin/estado"
          className="inline-flex min-h-11 items-center gap-2 border border-line bg-bg px-4 text-xs whitespace-nowrap text-ink transition-colors hover:border-accent hover:text-accent"
        >
          <Icon path={icons.activity} className="size-3.5" />
          Estado del servicio →
        </Link>
      </PageHeader>

      <HealthStrip
        dbOk={diag.dbOk}
        latencyMs={diag.dbLatencyMs}
        chunks={diag.assistantChunks}
        analytics={diag.analyticsEvents}
        rateLimits={diag.rateLimitBuckets}
      />

      <OperationsActions />
      <ExportCenter />
      <IntegrationsGrid items={diag.integrations} />
      <TableVolumes tables={diag.tables} />
    </>
  );
}
