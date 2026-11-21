import type { Metadata } from "next";
import Link from "next/link";
import { DashboardSearch } from "@/components/admin/dashboard-search";
import { Icon, icons } from "@/components/icons";
import { normalizeAdminSearchQuery } from "@/lib/admin-search";
import { requireAdminPage } from "@/lib/admin-session";
import { isCriticalAuditEntry } from "@/lib/audit-search";
import { formatChileDateTime } from "@/lib/chile-time";
import {
  adminAuditLog,
  adminCriticalAuditSummary,
  adminDashboardSearchItems,
  adminDashboardStats,
  adminRecentMessages,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false },
};

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminPage();
  const [params, stats, messages, auditPage, criticalAudit, searchItems] = await Promise.all([
    searchParams,
    adminDashboardStats(),
    adminRecentMessages(5),
    adminAuditLog({ page: 1 }),
    adminCriticalAuditSummary(),
    adminDashboardSearchItems(),
  ]);
  const initialQuery = normalizeAdminSearchQuery(params.q);
  const audit = auditPage.rows.slice(0, 8);
  const hasCriticalEvents = criticalAudit.count > 0;

  const cards = [
    { label: "Proyectos", value: stats.projects, href: "/admin/proyectos" },
    {
      label: "Experiencia",
      value: stats.experience,
      href: "/admin/experiencia",
    },
    {
      label: "Mensajes",
      value: stats.messages,
      href: "/admin/mensajes",
      note: stats.unreadMessages > 0 ? `${stats.unreadMessages} sin leer` : undefined,
    },
    {
      label: "Certificaciones",
      value: stats.certifications,
      href: "/admin/educacion",
    },
    { label: "Habilidades", value: stats.skills, href: "/admin/habilidades" },
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Dashboard</h1>
          <p className="mt-2 text-sm text-muted">Resumen del contenido y actividad del sitio.</p>
        </div>
        <Link
          href="/admin/analitica"
          className="inline-block border border-line bg-bg px-4 py-2.5 text-sm text-accent transition-colors hover:border-accent"
        >
          Ver analítica de visitas y conversiones →
        </Link>
      </div>

      <DashboardSearch items={searchItems} initialQuery={initialQuery} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="border border-line bg-bg p-5 transition-colors hover:border-accent"
          >
            <p className="text-xs tracking-wider text-muted uppercase">{card.label}</p>
            <p className="mt-2 font-serif text-4xl text-accent tabular-nums">{card.value}</p>
            {card.note ? <p className="mt-1 text-xs text-muted">{card.note}</p> : null}
          </Link>
        ))}

        {/* Contador de eventos de auditoría críticos (últimas 24 h) */}
        <Link
          href={criticalAudit.auditHref}
          data-testid="critical-audit-counter"
          className={`border p-5 transition-colors hover:border-accent ${
            hasCriticalEvents ? "border-accent/70 bg-accent/5" : "border-line bg-bg"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs tracking-wider text-muted uppercase">
              <Icon path={icons.trash} className="size-3.5 text-accent" />
              Eventos críticos (24 h)
            </p>
            <span
              className={`px-1.5 py-0.5 text-[10px] tracking-wider uppercase ${
                hasCriticalEvents
                  ? "border border-accent/40 bg-accent/15 font-medium text-accent"
                  : "border border-line text-muted"
              }`}
            >
              {hasCriticalEvents ? "Alerta 24 h" : "Sin alertas"}
            </span>
          </div>
          <p className="mt-2 font-serif text-4xl text-accent tabular-nums">{criticalAudit.count}</p>
          <p className="mt-1 text-xs text-ink">{criticalAudit.summaryLabel}</p>
          <p className="mt-0.5 text-[11px] text-muted">
            Borrados de cursos, plantillas y contenido →
          </p>
        </Link>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Últimos mensajes */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-xl">
              <Icon path={icons.inbox} className="size-4 text-accent" />
              Últimos mensajes
            </h2>
            <Link href="/admin/mensajes" className="text-xs text-muted hover:text-accent">
              Ver todos →
            </Link>
          </div>
          <div className="space-y-3">
            {messages.length === 0 ? (
              <p className="border border-line bg-bg p-5 text-sm text-muted">
                Todavía no hay mensajes.
              </p>
            ) : (
              messages.map((message) => (
                <article
                  key={message.id}
                  className={`border bg-bg p-4 ${
                    message.read ? "border-line" : "border-accent/50"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium">
                      {message.name}
                      {!message.read ? (
                        <span className="ml-2 bg-accent/10 px-1.5 py-0.5 text-[10px] tracking-wider text-accent uppercase">
                          nuevo
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted">{formatChileDateTime(message.createdAt)}</p>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-muted">{message.body}</p>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Actividad reciente */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-xl">
              <Icon path={icons.history} className="size-4 text-accent" />
              Actividad reciente
            </h2>
            <Link href="/admin/auditoria" className="text-xs text-muted hover:text-accent">
              Ver auditoría →
            </Link>
          </div>
          <div className="border border-line bg-bg">
            {hasCriticalEvents ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-accent/40 bg-accent/5 px-4 py-2.5 text-xs">
                <p className="text-ink">
                  <span className="font-medium text-accent">
                    {criticalAudit.count}{" "}
                    {criticalAudit.count === 1 ? "acción destructiva" : "acciones destructivas"}
                  </span>{" "}
                  en las últimas 24 h ({criticalAudit.summaryLabel}).
                </p>
                <Link
                  href={criticalAudit.auditHref}
                  className="font-medium text-accent hover:underline"
                >
                  Filtrar borrados →
                </Link>
              </div>
            ) : null}
            {audit.length === 0 ? (
              <p className="p-5 text-sm text-muted">Sin actividad registrada.</p>
            ) : (
              <ul className="divide-y divide-line">
                {audit.map((entry) => {
                  const isCritical = isCriticalAuditEntry(entry);
                  return (
                    <li
                      key={entry.id}
                      className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <p>
                        {isCritical ? (
                          <span className="mr-2 border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] tracking-wider text-accent uppercase">
                            crítico
                          </span>
                        ) : null}
                        <span className="text-muted">{entry.userEmail}</span> {entry.action}{" "}
                        <span className="text-accent">{entry.entity}</span>
                        {entry.detail ? (
                          <span className="text-muted"> · {entry.detail}</span>
                        ) : null}
                      </p>
                      <p className="shrink-0 text-xs text-muted">
                        {formatChileDateTime(entry.createdAt)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
