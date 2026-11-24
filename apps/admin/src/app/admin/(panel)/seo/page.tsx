import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { requireAdminPage } from "@/lib/admin-session";
import { adminSeoAuditReport } from "@/lib/data";
import type { SeoFinding, SeoSeverity } from "@/lib/seo/audit";

export const metadata: Metadata = {
  title: "Auditoría SEO",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const SEVERITY_ORDER: Record<SeoSeverity, number> = {
  critical: 0,
  warning: 1,
  ok: 2,
};

const SEVERITY_LABELS: Record<SeoSeverity, string> = {
  critical: "Crítico",
  warning: "Mejora",
  ok: "Correcto",
};

const SEVERITY_STYLES: Record<SeoSeverity, string> = {
  critical: "border-signal/60 text-signal",
  warning: "border-accent/50 text-accent",
  ok: "border-line text-muted",
};

function ScoreSummary({
  score,
  critical,
  warning,
  ok,
}: {
  score: number;
  critical: number;
  warning: number;
  ok: number;
}) {
  const scoreTone = score >= 85 ? "text-accent" : score >= 60 ? "text-ink" : "text-signal";
  return (
    <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Puntaje de salud</p>
        <p className={`mt-2 font-serif text-4xl ${scoreTone}`}>{score}/100</p>
        <p className="mt-1 text-xs text-muted">reglas determinísticas · coste $0</p>
      </div>
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Críticos</p>
        <p className={`mt-2 font-serif text-3xl ${critical > 0 ? "text-signal" : "text-ink"}`}>
          {critical}
        </p>
        <p className="mt-1 text-xs text-muted">afectan indexación o ventas</p>
      </div>
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Oportunidades de mejora</p>
        <p className="mt-2 font-serif text-3xl">{warning}</p>
        <p className="mt-1 text-xs text-muted">recomendaciones editoriales</p>
      </div>
      <div className="border border-line bg-bg p-5">
        <p className="text-xs tracking-wider text-muted uppercase">Verificaciones OK</p>
        <p className="mt-2 font-serif text-3xl text-accent">{ok}</p>
        <p className="mt-1 text-xs text-muted">secciones completas</p>
      </div>
    </div>
  );
}

function FindingCard({ item }: { item: SeoFinding }) {
  return (
    <article className="flex flex-wrap items-start justify-between gap-4 border border-line bg-bg p-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${SEVERITY_STYLES[item.severity]}`}
          >
            {SEVERITY_LABELS[item.severity]}
          </span>
          <span className="text-xs tracking-wider text-muted uppercase">{item.section}</span>
        </div>
        <h3 className="mt-2 font-medium">{item.title}</h3>
        <p className="mt-1 text-sm text-muted">{item.detail}</p>
      </div>
      <Link
        href={item.href}
        className="inline-flex min-h-9 shrink-0 items-center gap-1 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
      >
        {item.severity === "ok" ? "Revisar" : "Corregir"} →
      </Link>
    </article>
  );
}

export default async function AdminSeoAuditPage() {
  await requireAdminPage();
  const report = await adminSeoAuditReport();
  const sorted = [...report.findings].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );

  return (
    <>
      <PageHeader
        title="Auditoría SEO y calidad editorial"
        description="Verificación automática en tiempo real sobre todo el contenido publicado: slugs, metadatos, fichas MVP, cursos con lecciones y completitud del CV."
      >
        <Link
          href="/admin/sugerencias"
          className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3.5 text-xs text-accent transition-colors hover:border-accent"
        >
          <Icon path={icons.sparkles} className="size-3.5" />
          Complementar con Mejora IA
        </Link>
      </PageHeader>

      <ScoreSummary
        score={report.score}
        critical={report.summary.critical}
        warning={report.summary.warning}
        ok={report.summary.ok}
      />

      <section className="space-y-3" aria-label="Hallazgos de auditoría">
        {sorted.map((item) => (
          <FindingCard key={item.id} item={item} />
        ))}
      </section>
    </>
  );
}
