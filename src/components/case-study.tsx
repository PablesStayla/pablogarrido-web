import Link from "next/link";
import type { ReactNode } from "react";
import { PrintButton } from "@/components/print-button";
import { PrintDocumentShell } from "@/components/print-document-chrome";
import { buildCasePrintMeta } from "@/lib/print-meta";

export type CaseStudyAnchor = { id: string; label: string };

export function CaseStudyDocument({
  number,
  category,
  title,
  children,
}: {
  number: string;
  category: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <article className="case-page">
      <PrintDocumentShell meta={buildCasePrintMeta({ number, category, title })}>
        {children}
      </PrintDocumentShell>
    </article>
  );
}

type HeaderProps = {
  number: string;
  category: string;
  title: string;
  lead: string;
  sourceType: string;
  horizon: string;
  technologies: string[];
  primaryHref: string;
  primaryText: string;
};

export function CaseStudyHeader({
  number,
  category,
  title,
  lead,
  sourceType,
  horizon,
  technologies,
  primaryHref,
  primaryText,
}: HeaderProps) {
  return (
    <header className="case-hero">
      <div className="portfolio-container">
        <nav aria-label="Ruta de navegación" className="case-breadcrumb">
          <Link href="/">Inicio</Link>
          <span aria-hidden="true">/</span>
          <Link href="/#ingenieria-y-datos">Ingeniería y Datos</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Caso {number}</span>
        </nav>
        <div className="case-hero-grid">
          <div>
            <p className="case-kicker">
              <span className="case-kicker-line" aria-hidden="true" />
              Caso {number} / {category}
            </p>
            <h1>
              {title}
              <span className="copper-dot">.</span>
            </h1>
            <p className="case-lead">{lead}</p>
            <div className="case-hero-actions">
              <a className="case-cta-primary" href={primaryHref}>
                {primaryText} <span aria-hidden="true">↓</span>
              </a>
              <Link className="case-cta-secondary" href="/cv">
                Ver trayectoria <span aria-hidden="true">↗</span>
              </Link>
              <PrintButton
                label="Imprimir"
                ariaLabel="Imprimir caso de estudio"
                className="case-cta-secondary case-cta-print"
              />
            </div>
          </div>
          <aside className="case-hero-facts" aria-label="Ficha del proyecto">
            <div>
              <span>Procedencia</span>
              <strong>{sourceType}</strong>
            </div>
            <div>
              <span>Período o alcance</span>
              <strong>{horizon}</strong>
            </div>
            <div>
              <span>Tecnologías</span>
              <ul>
                {technologies.map((technology) => (
                  <li key={technology}>{technology}</li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </header>
  );
}

export function CaseStudyBody({
  anchors,
  children,
}: {
  anchors: CaseStudyAnchor[];
  children: ReactNode;
}) {
  return (
    <div className="case-study-main portfolio-container">
      <aside className="case-aside" aria-label="Contenido del caso">
        <nav aria-label="Índice del caso">
          <p className="case-aside-eyebrow">Contenido / navegación</p>
          <ol>
            {anchors.map((anchor, index) => (
              <li key={anchor.id}>
                <a href={`#${anchor.id}`}>
                  <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  {anchor.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </aside>
      <div className="case-study-content">{children}</div>
    </div>
  );
}

export function CaseStudySection({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="case-content-section" id={id} aria-labelledby={`${id}-title`}>
      <p className="case-section-eyebrow">{eyebrow}</p>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

export function CaseStudyProcess({ stages }: { stages: { title: string; detail: string }[] }) {
  return (
    <ol className="case-process" aria-label="Proceso técnico">
      {stages.map((stage, index) => (
        <li className="case-process-item" key={stage.title}>
          <span className="case-process-number">{String(index + 1).padStart(2, "0")}</span>
          <div>
            <strong>{stage.title}</strong>
            <p>{stage.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function CaseStudyNext({
  href,
  label,
  title,
}: {
  href: string;
  label: string;
  title: string;
}) {
  return (
    <Link href={href} className="case-next">
      <span>
        <small>{label}</small>
        <strong>{title}</strong>
      </span>
      <span aria-hidden="true">↗</span>
    </Link>
  );
}
