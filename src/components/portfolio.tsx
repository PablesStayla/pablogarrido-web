import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { ContactForm } from "@/components/contact-form";
import { Reveal } from "@/components/reveal";
import type { SiteSettings } from "@/lib/data";
import type { AboutSection, Dictionary, FeaturedProject, Headline } from "@/lib/i18n/es";

function HeadlineBlock({ headline }: { headline: Headline }) {
  return (
    <>
      {headline.lines.map((line) => (
        <Fragment key={line}>
          {line}
          <br />
        </Fragment>
      ))}
      <em>{headline.accent}</em>
    </>
  );
}

type PortfolioProps = {
  settings: SiteSettings;
  dict: Dictionary;
  lang?: "en";
  role: string;
  about: AboutSection;
  projects: FeaturedProject[];
  experience?: Array<{
    id: number;
    period: string;
    role: string;
    company: string;
  }>;
};

/**
 * Portada mínima orientada a quién decide contratar: identidad, trabajo
 * destacado con evidencia, una línea de trayectoria y contacto. Cursos,
 * laboratorio, indicadores y la historia completa viven en sus páginas.
 */
export function Portfolio({
  settings,
  dict,
  lang,
  role,
  about,
  projects,
  experience = [],
}: PortfolioProps) {
  const hero = dict.hero;

  return (
    <div className="portfolio" lang={lang}>
      <section className="portfolio-hero" aria-labelledby="intro-title">
        <div className="portfolio-container hero-grid">
          <div className="hero-copy">
            <div className="hero-badge">
              <span className="status-dot" /> {hero.availability}
            </div>
            <h1 id="intro-title" className="hero-title">
              Pablo
              <br />
              Garrido<span className="brand-dot">.</span>
            </h1>
            <p className="hero-role-banner">{role}</p>
            <p className="hero-manifesto">
              <HeadlineBlock headline={hero.manifesto} />
            </p>
            <p className="hero-description">{hero.description}</p>
            <div className="hero-actions">
              <Link className="portfolio-button primary" href={`#${dict.contact.id}`}>
                {hero.contactCta} <span aria-hidden="true">→</span>
              </Link>
              <Link className="portfolio-button outline" href="/proyectos">
                {dict.projects.ctaAll} <span aria-hidden="true">↗</span>
              </Link>
              <Link className="portfolio-button outline" href="/cv">
                {dict.career.cta} <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <p className="hero-location">{hero.location}</p>
          </div>
          <div className="hero-portrait-card">
            <div className="hero-portrait-media">
              <Image
                src="/pablo-garrido-sin-reflejo.webp"
                width={1254}
                height={1254}
                alt={hero.portraitAlt}
                priority
                sizes="(max-width: 760px) 90vw, 42vw"
                className="hero-portrait-image"
              />
            </div>
            <div className="hero-portrait-meta">
              <div className="portrait-identity">
                <strong className="portrait-name">Pablo Garrido</strong>
                <span className="portrait-title">Ing. Civil Metalúrgico</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id={dict.projects.anchor} className="portfolio-projects">
        <div className="portfolio-container">
          <Reveal>
            <div className="section-topline">
              <div>
                <p className="eyebrow">{dict.projects.eyebrow}</p>
                <h2>
                  <HeadlineBlock headline={dict.projects.heading} />
                </h2>
              </div>
              <Link className="text-link" href="/proyectos">
                {dict.projects.ctaAll} ↗
              </Link>
            </div>
          </Reveal>
          <div className="selected-projects">
            {projects.length === 0 ? (
              <p className="portfolio-empty">{dict.projects.empty}</p>
            ) : (
              projects.map((project, i) => (
                <Reveal key={project.id}>
                  <article className="selected-project">
                    <div className="selected-project-body">
                      <div className={`project-art project-art-${i}`} aria-hidden="true">
                        <span className="art-index">0{i + 1}</span>
                        {i === 0 ? (
                          <div className="mineral-grains">
                            <i />
                            <i />
                            <i />
                            <i />
                            <i />
                          </div>
                        ) : i === 1 ? (
                          <div className="cyclone-art">
                            <i />
                            <i />
                          </div>
                        ) : (
                          <div className="data-art">
                            <span>input</span>
                            <span>model</span>
                            <span>insight ↗</span>
                          </div>
                        )}
                        <span className="art-footnote">
                          {dict.projects.artFootnotes[i] ?? dict.projects.artFootnotes[0]}
                        </span>
                      </div>
                      <div className="project-details">
                        <p className="eyebrow">{project.meta}</p>
                        <h3>
                          <Link className="project-link" href={project.href}>
                            {project.title}
                          </Link>
                        </h3>
                        <p>{project.summary}</p>
                        {project.outcome ? (
                          <p className="project-outcome">{project.outcome}</p>
                        ) : null}
                        <ul className="portfolio-tags">
                          {project.tags.map((tag) => (
                            <li key={tag}>{tag}</li>
                          ))}
                        </ul>
                        <span className="project-open" aria-hidden="true">
                          {dict.projects.open} ↗
                        </span>
                      </div>
                    </div>
                  </article>
                </Reveal>
              ))
            )}
          </div>
          {projects.length > 0 ? <p className="technical-note">{dict.projects.footnote}</p> : null}
        </div>
      </section>

      <section id={about.anchor} className="portfolio-about">
        <div className="portfolio-container">
          <Reveal>
            <p className="eyebrow">{about.eyebrow}</p>
            <div className="about-grid">
              {typeof about.heading === "string" ? (
                <h2>{about.heading}</h2>
              ) : (
                <h2>
                  <HeadlineBlock headline={about.heading} />
                </h2>
              )}
              <div>
                <p className="lead-copy">{about.paragraphs[0]}</p>
                {about.paragraphs.slice(1).map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {about.cta ? (
                  <Link className="text-link" href="/cv">
                    {about.cta} <span aria-hidden="true">↗</span>
                  </Link>
                ) : null}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {experience.length > 0 ? (
        <section id="trayectoria" aria-label={dict.career.eyebrow} className="border-t border-line">
          <div className="portfolio-container trajectory">
            <div className="trajectory-head">
              <p className="eyebrow">{dict.career.eyebrow}</p>
              <Link className="text-link" href="/cv">
                {dict.career.cta} <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className="trajectory-grid">
              {experience.slice(0, 3).map((job) => (
                <div key={job.id} className="trajectory-item">
                  <p className="trajectory-period">{job.period}</p>
                  <p className="trajectory-role">{job.role}</p>
                  <p className="trajectory-company">{job.company}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section id={dict.contact.id} className="portfolio-contact">
        <div className="portfolio-container contact-grid">
          <div>
            <p className="eyebrow">{dict.contact.eyebrow}</p>
            <h2>
              <HeadlineBlock headline={dict.contact.heading} />
            </h2>
            <p>{dict.contact.intro}</p>
            <a className="contact-email" href={`mailto:${settings.email}`}>
              {settings.email} <span aria-hidden="true">↗</span>
            </a>
            <div className="contact-links">
              <Link href="/cv">{dict.contact.cvLabel}</Link>
              <a href={settings.github} target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
              {settings.linkedin ? (
                <a href={settings.linkedin} target="_blank" rel="noreferrer">
                  LinkedIn ↗
                </a>
              ) : null}
            </div>
          </div>
          <div className="contact-form-panel">
            <h3>{dict.contact.panelHeading}</h3>
            {dict.contact.useForm ? (
              <ContactForm />
            ) : (
              <>
                <p>{dict.contact.panelIntro}</p>
                <a
                  className="portfolio-button primary mt-6"
                  href={`mailto:${settings.email}?subject=${encodeURIComponent(
                    dict.contact.ctaSubject ?? "",
                  )}`}
                >
                  {dict.contact.ctaLabel} ↗
                </a>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
