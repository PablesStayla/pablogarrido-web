import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { ProjectInteractiveDemo } from "@/components/project-interactive-demo";
import { getProjectBySlug, getProjects } from "@/lib/data";
import { fetchChileMiningExports } from "@/lib/mining-wdi";
import { buildProjectStructuredData } from "@/lib/seo/structured-data";
import { buildPageMetadata } from "@/lib/site";

export const revalidate = 0;

type ProjectData = NonNullable<Awaited<ReturnType<typeof getProjectBySlug>>>;
type StatusMeta = { label: string; tone: string };

const STATUS_LABELS: Record<string, StatusMeta> = {
  completado: { label: "Completado", tone: "border-line bg-surface text-muted" },
  mvp: {
    label: "MVP Funcional",
    tone: "border-accent/40 bg-accent/10 text-accent font-semibold",
  },
  en_desarrollo: {
    label: "En desarrollo",
    tone: "border-signal/40 bg-signal/10 text-signal font-semibold",
  },
  prototipo: { label: "Prototipo", tone: "border-line bg-surface text-muted" },
};

const INTERACTIVE_DEMO_SLUGS = new Set([
  "analitica-procesos-industriales",
  "cartografia-minera-sig",
  "mineria-datos-abiertos",
  "simulacion-metalurgica-flotacion-pourbaix",
]);

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  return buildPageMetadata({
    path: `/proyectos/${slug}`,
    title: project.title,
    description: project.summary,
    robots: { index: true },
    hasRouteOgImage: true,
  });
}

function DemoStreamFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-72 items-center justify-center border border-line bg-surface p-8 text-xs text-muted"
    >
      Cargando indicadores en vivo del Banco Mundial…
    </div>
  );
}

async function MiningIndicatorsDemo() {
  const miningObservations = await fetchChileMiningExports().catch(() => []);
  return (
    <ProjectInteractiveDemo slug="mineria-datos-abiertos" miningObservations={miningObservations} />
  );
}

function ProjectHeader({ project, statusMeta }: { project: ProjectData; statusMeta: StatusMeta }) {
  return (
    <header className="border-b border-line pb-10">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          {project.category} · {project.year}
        </p>
        <span
          className={`border px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${statusMeta.tone}`}
        >
          {statusMeta.label}
        </span>
      </div>
      <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-ink md:text-5xl text-balance">
        {project.title}
        <span className="text-accent">.</span>
      </h1>
      <p className="mt-6 max-w-3xl text-lg leading-relaxed text-muted text-balance">
        {project.summary}
      </p>
      {project.outcome ? (
        <div className="mt-6 max-w-3xl border-l-2 border-accent bg-surface px-5 py-3.5">
          <p className="text-xs font-semibold tracking-wider text-accent uppercase">
            Resultado verificable
          </p>
          <p className="mt-1 text-sm font-medium leading-relaxed text-ink">{project.outcome}</p>
        </div>
      ) : null}
    </header>
  );
}

function ProjectFeaturesSection({ features }: { features: string[] }) {
  if (features.length === 0) return null;
  return (
    <section aria-labelledby="features-titulo">
      <h2
        id="features-titulo"
        className="text-xs font-semibold tracking-widest text-accent uppercase"
      >
        02 / Capacidades y funcionalidades
      </h2>
      <ul className="mt-4 space-y-3">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-3 text-sm text-muted">
            <span
              aria-hidden="true"
              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
            />
            <span className="leading-relaxed text-ink">{feature}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProjectDemoSection({ slug, active }: { slug: string; active: boolean }) {
  if (!active) return null;
  return (
    <section id="demo" aria-labelledby="demo-titulo" className="pt-4">
      <h2
        id="demo-titulo"
        className="mb-4 text-xs font-semibold tracking-widest text-accent uppercase"
      >
        03 / Demostración técnica interactiva
      </h2>
      {slug === "mineria-datos-abiertos" ? (
        <Suspense fallback={<DemoStreamFallback />}>
          <MiningIndicatorsDemo />
        </Suspense>
      ) : (
        <ProjectInteractiveDemo slug={slug} />
      )}
    </section>
  );
}

function ProjectDemoAction({
  demoUrl,
  hasInteractiveDemo,
}: {
  demoUrl: string;
  hasInteractiveDemo: boolean;
}) {
  const hasExternalDemo = Boolean(demoUrl) && !demoUrl.startsWith("/proyectos/");
  if (hasExternalDemo) {
    return (
      <a
        href={demoUrl}
        target="_blank"
        rel="noreferrer"
        className="flex w-full items-center justify-center gap-2 border border-accent bg-accent py-2.5 text-xs font-semibold tracking-wider text-bg uppercase transition-colors hover:opacity-90"
      >
        Abrir demo externa ↗
      </a>
    );
  }
  if (!hasInteractiveDemo) return null;
  return (
    <a
      href="#demo"
      className="flex w-full items-center justify-center gap-2 border border-accent bg-accent/10 py-2.5 text-xs font-semibold tracking-wider text-accent uppercase transition-colors hover:bg-accent hover:text-bg"
    >
      Explorar demo en esta página ↓
    </a>
  );
}

function ProjectSidebar({
  project,
  statusMeta,
  hasInteractiveDemo,
}: {
  project: ProjectData;
  statusMeta: StatusMeta;
  hasInteractiveDemo: boolean;
}) {
  return (
    <aside aria-label="Ficha técnica del producto" className="space-y-8">
      <div className="border border-line bg-surface p-6">
        <h3 className="text-xs font-semibold tracking-widest text-accent uppercase">
          Ficha Técnica
        </h3>
        <dl className="mt-5 space-y-4 text-xs">
          <div>
            <dt className="text-muted">Estado</dt>
            <dd className="mt-1 font-medium text-ink">{statusMeta.label}</dd>
          </div>
          <div>
            <dt className="text-muted">Categoría</dt>
            <dd className="mt-1 font-medium text-ink">{project.category}</dd>
          </div>
          <div>
            <dt className="text-muted">Año / Periodo</dt>
            <dd className="mt-1 font-medium text-ink">{project.year}</dd>
          </div>
          <div>
            <dt className="text-muted">Tecnologías y herramientas</dt>
            <dd className="mt-2 flex flex-wrap gap-1.5">
              {project.tags.map((tag) => (
                <span
                  key={tag}
                  className="border border-line bg-bg px-2 py-0.5 text-[11px] text-muted"
                >
                  {tag}
                </span>
              ))}
            </dd>
          </div>
        </dl>
        <div className="mt-8 space-y-3 border-t border-line pt-6">
          {project.repoUrl ? (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 border border-line bg-bg py-2.5 text-xs font-semibold tracking-wider text-ink uppercase transition-colors hover:border-accent hover:text-accent"
            >
              Ver código en GitHub ↗
            </a>
          ) : null}
          <ProjectDemoAction demoUrl={project.demoUrl} hasInteractiveDemo={hasInteractiveDemo} />
        </div>
      </div>

      <div className="border border-line p-6">
        <h3 className="text-xs font-semibold tracking-widest text-muted uppercase">
          Contacto y Consultoría
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          ¿Te interesa implementar un producto similar o evaluar un desarrollo para tu operación?
        </p>
        <Link
          href="/#contacto"
          className="mt-4 inline-block text-xs font-semibold text-accent hover:underline"
        >
          Hablemos por formulario o correo →
        </Link>
      </div>
    </aside>
  );
}

function ProjectProblemSection({ problem }: { problem: string }) {
  if (!problem) return null;
  return (
    <section aria-labelledby="problema-titulo">
      <h2
        id="problema-titulo"
        className="text-xs font-semibold tracking-widest text-accent uppercase"
      >
        01 / Problema que resuelve
      </h2>
      <p className="mt-4 text-base leading-relaxed text-ink md:text-lg">{problem}</p>
    </section>
  );
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [project, reqHeaders] = await Promise.all([getProjectBySlug(slug), headers()]);
  if (!project) notFound();

  const nonce = reqHeaders.get("x-nonce") ?? undefined;
  const statusMeta = STATUS_LABELS[project.developmentStatus] ?? STATUS_LABELS.completado;
  const hasInteractiveDemo = INTERACTIVE_DEMO_SLUGS.has(slug);
  const jsonLd = buildProjectStructuredData(project, hasInteractiveDemo);

  return (
    <article className="mx-auto max-w-5xl px-6 py-16 md:py-24">
      <JsonLd data={jsonLd} nonce={nonce} />
      <Breadcrumbs
        items={[
          { label: "Inicio", href: "/" },
          { label: "Proyectos / MVPs", href: "/proyectos" },
          { label: project.title },
        ]}
      />
      <ProjectHeader project={project} statusMeta={statusMeta} />
      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_320px]">
        <div className="space-y-12">
          <ProjectProblemSection problem={project.problem} />
          <ProjectFeaturesSection features={project.features} />
          <ProjectDemoSection slug={slug} active={hasInteractiveDemo} />
        </div>
        <ProjectSidebar
          project={project}
          statusMeta={statusMeta}
          hasInteractiveDemo={hasInteractiveDemo}
        />
      </div>
      <footer className="mt-20 border-t border-line pt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/proyectos" className="text-sm font-medium text-muted hover:text-accent">
            ← Volver a todos los proyectos
          </Link>
          <Link href="/cv" className="text-sm font-medium text-accent hover:underline">
            Ver expediente profesional completo (CV) →
          </Link>
        </div>
      </footer>
    </article>
  );
}
