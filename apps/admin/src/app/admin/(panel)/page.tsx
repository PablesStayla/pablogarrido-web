import type { Metadata } from "next";
import Link from "next/link";
import { DashboardAiSummary } from "@/components/admin/dashboard-ai-summary";
import { Icon, icons } from "@/components/icons";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import {
  adminAuditLog,
  adminDashboardStats,
  adminDraftCounts,
  adminPendingSuggestionCount,
  adminPurchaseStats,
  adminRecentMessages,
  adminSeoAuditReport,
  adminTrashCount,
} from "@/lib/data";
import { formatClp } from "@/lib/money";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false },
};

function AttentionItem({
  label,
  value,
  href,
  note,
  urgent,
}: {
  label: string;
  value: string | number;
  href: string;
  note: string;
  urgent: boolean;
}) {
  return (
    <Link
      href={href}
      className={`border bg-bg p-4 transition-colors hover:border-accent ${
        urgent ? "border-signal/50" : "border-line"
      }`}
    >
      <p className="text-xs tracking-wider text-muted uppercase">{label}</p>
      <p className={`mt-1 font-serif text-3xl ${urgent ? "text-signal" : "text-ink"}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </Link>
  );
}

function DashboardQuickActions() {
  return (
    <div className="mt-4 flex flex-wrap gap-2 text-xs">
      <Link
        href="/admin/proyectos?new=1"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3 text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.plus} className="size-3.5" />
        Nuevo proyecto
      </Link>
      <Link
        href="/admin/cursos?new=1"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3 text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.plus} className="size-3.5" />
        Nuevo curso
      </Link>
      <Link
        href="/admin/plantillas?new=1"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3 text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.plus} className="size-3.5" />
        Nueva plantilla
      </Link>
      <Link
        href="/admin/seo"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3 text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.shield} className="size-3.5" />
        Auditoría SEO
      </Link>
      <Link
        href="/admin/sistema"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3 text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.server} className="size-3.5" />
        Centro del sistema
      </Link>
      <a
        href="/admin/exportar"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3 text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.download} className="size-3.5" />
        Exportar JSON
      </a>
      <Link
        href="/admin/analitica"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3 text-accent transition-colors hover:border-accent"
      >
        <Icon path={icons.activity} className="size-3.5" />
        Ver analítica
      </Link>
    </div>
  );
}

type RecentMessage = Awaited<ReturnType<typeof adminRecentMessages>>[number];
type RecentAudit = Awaited<ReturnType<typeof adminAuditLog>>["rows"][number];

function RecentMessagesSection({ messages }: { messages: RecentMessage[] }) {
  return (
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
              className={`border bg-bg p-4 ${message.read ? "border-line" : "border-accent/50"}`}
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
  );
}

function RecentAuditSection({ entries }: { entries: RecentAudit[] }) {
  return (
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
        {entries.length === 0 ? (
          <p className="p-5 text-sm text-muted">Sin actividad registrada.</p>
        ) : (
          <ul className="divide-y divide-line">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm"
              >
                <p>
                  <span className="text-muted">{entry.userEmail}</span> {entry.action}{" "}
                  <span className="text-accent">{entry.entity}</span>
                  {entry.detail ? <span className="text-muted"> · {entry.detail}</span> : null}
                </p>
                <p className="shrink-0 text-xs text-muted">
                  {formatChileDateTime(entry.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

async function safePurchaseStats() {
  try {
    return await adminPurchaseStats();
  } catch {
    return { approved: 0, pending: 0, revenueClp: 0, monthRevenueClp: 0 };
  }
}

async function safeSeoReport() {
  try {
    return await adminSeoAuditReport();
  } catch {
    return null;
  }
}

type DashboardCard = { label: string; value: string; href: string; note?: string };

function buildDashboardCards(
  stats: Awaited<ReturnType<typeof adminDashboardStats>>,
  salesStats: Awaited<ReturnType<typeof safePurchaseStats>>,
  seo: Awaited<ReturnType<typeof safeSeoReport>>,
): DashboardCard[] {
  return [
    {
      label: "Ingresos del mes",
      value: formatClp(salesStats.monthRevenueClp),
      href: "/admin/ventas",
      note: `${salesStats.approved} aprobadas · ${salesStats.pending} pendientes`,
    },
    {
      label: "Salud SEO",
      value: seo ? `${seo.score}/100` : "—",
      href: "/admin/seo",
      note: seo
        ? `${seo.summary.critical} críticos · ${seo.summary.warning} mejoras`
        : "revisar auditoría",
    },
    { label: "Proyectos", value: String(stats.projects), href: "/admin/proyectos" },
    { label: "Experiencia", value: String(stats.experience), href: "/admin/experiencia" },
    {
      label: "Mensajes",
      value: String(stats.messages),
      href: "/admin/mensajes",
      note: stats.unreadMessages > 0 ? `${stats.unreadMessages} sin leer` : undefined,
    },
    { label: "Certificaciones", value: String(stats.certifications), href: "/admin/educacion" },
  ];
}

export default async function AdminDashboardPage() {
  await requireAdminPage();
  const [stats, messages, auditPage, drafts, pendingSuggestions, trashCount, salesStats, seo] =
    await Promise.all([
      adminDashboardStats(),
      adminRecentMessages(5),
      adminAuditLog({ page: 1 }),
      adminDraftCounts(),
      adminPendingSuggestionCount(),
      adminTrashCount(),
      safePurchaseStats(),
      safeSeoReport(),
    ]);

  const audit = auditPage.rows.slice(0, 8);
  const lastActivity = auditPage.rows[0]?.createdAt;
  const draftTotal = drafts.projects + drafts.courses + drafts.templates;
  const cards = buildDashboardCards(stats, salesStats, seo);

  return (
    <>
      <div className="mb-8">
        <h1 className="font-serif text-3xl tracking-tight">Dashboard</h1>
        <p className="mt-2 text-sm text-muted">Resumen del contenido y actividad del sitio.</p>
        {lastActivity ? (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <Icon path={icons.clock} className="size-3.5" />
            Última actividad: {formatChileDateTime(lastActivity)}
          </p>
        ) : null}
        <DashboardQuickActions />
      </div>

      <DashboardAiSummary />

      <section className="mb-10" aria-label="Requiere tu atención">
        <h2 className="mb-3 flex items-center gap-2 font-serif text-xl">Requiere tu atención</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AttentionItem
            label="Mensajes sin leer"
            value={stats.unreadMessages}
            href="/admin/mensajes?filter=unread"
            note="sin leer"
            urgent={stats.unreadMessages > 0}
          />
          <AttentionItem
            label="Sugerencias IA"
            value={pendingSuggestions}
            href="/admin/sugerencias"
            note="pendientes de revisar"
            urgent={pendingSuggestions > 0}
          />
          <AttentionItem
            label="Borradores"
            value={draftTotal}
            href="/admin/proyectos?status=draft"
            note={`${drafts.projects} proyectos · ${drafts.courses} cursos · ${drafts.templates} plantillas`}
            urgent={false}
          />
          <AttentionItem
            label="En la papelera"
            value={trashCount}
            href="/admin/papelera"
            note="elementos eliminados"
            urgent={false}
          />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="border border-line bg-bg p-5 transition-colors hover:border-accent"
          >
            <p className="text-xs tracking-wider text-muted uppercase">{card.label}</p>
            <p className="mt-2 font-serif text-4xl text-accent">{card.value}</p>
            {card.note ? <p className="mt-1 text-xs text-muted">{card.note}</p> : null}
          </Link>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <RecentMessagesSection messages={messages} />
        <RecentAuditSection entries={audit} />
      </div>
    </>
  );
}
