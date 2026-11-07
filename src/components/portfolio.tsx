import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { ContactForm } from "@/components/contact-form";
import { CourseCard } from "@/components/course-card";
import { ProcessStory } from "@/components/process-story";
import { RecruiterShowcase } from "@/components/recruiter-showcase";
import { Reveal } from "@/components/reveal";
import type { CourseRow, SiteSettings } from "@/lib/data";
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
  stats: { value: string; label: string }[];
  about: AboutSection;
  projects: FeaturedProject[];
  courses?: CourseRow[];
  experience?: Array<{
    id: number;
    period: string;
    role: string;
    company: string;
    highlight: string;
  }>;
};

export function Portfolio({
  settings,
  dict,
  lang,
  role,
  stats,
  about,
  projects,
  courses = [],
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
              Garrido<span className="copper-dot">.</span>
            </h1>
            <p className="hero-role-banner">{role}</p>
            <p className="hero-manifesto">
              <HeadlineBlock headline={hero.manifesto} />
            </p>
            <p className="hero-description">{hero.description}</p>
            <div className="hero-actions">
              <Link className="portfolio-button primary" href="/cursos">
                Ver Cursos & Formación <span aria-hidden="true">→</span>
              </Link>
              <Link className="portfolio-button" href="/laboratorio">
                Laboratorio Metalúrgico <span aria-hidden="true">↗</span>
              </Link>
              <a className="portfolio-button outline" href="/cv-pablo-garrido.pdf" download>
                {hero.downloadCta} <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="hero-credentials">
              <div className="credential-pill">
                <span className="credential-tag">🎓 Alma máter</span>
                <span className="credential-text">Universidad de Concepción</span>
              </div>
              <div className="credential-pill">
                <span className="credential-tag">🔬 Especialidad</span>
                <span className="credential-text">Flotación & Metalurgia Extractiva</span>
              </div>
              <div className="credential-pill">
                <span className="credential-tag">💻 Tecnología</span>
                <span className="credential-text">Simulación CFD · Python · SQL</span>
              </div>
            </div>
            <div className="hero-case-links">
              <Link href="/casos/analitica-industrial" className="text-link">
                Caso de Estudio Industrial (Python & SQL) ↗
              </Link>
              <span className="mx-2 text-muted">·</span>
              <Link href="/indicadores-mineros" className="text-link">
                Indicadores de Minería Abierta ↗
              </Link>
            </div>
            <p className="hero-location">{hero.location}</p>
          </div>
          <div className="hero-portrait-card">
            <div className="hero-portrait-media">
              <Image
                src="/pablo-garrido-sin-reflejo.png"
                width={800}
                height={900}
                alt={hero.portraitAlt}
                priority
                sizes="(max-width: 760px) 90vw, 42vw"
                className="hero-portrait-image"
              />
            </div>
            <div className="hero-portrait-meta">
              <div className="portrait-identity">
                <strong className="portrait-name">Pablo Garrido M.</strong>
                <span className="portrait-title">Ing. Civil Metalúrgico</span>
              </div>
              <div className="portrait-geo">
                <span>{hero.portraitCaption[0]}</span>
                <span>{hero.portraitCaption[1]}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="portfolio-container hero-bottom">
          <a href={`#${about.anchor}`}>
            {hero.scrollHint} <span aria-hidden="true">↓</span>
          </a>
          <span>{hero.tag}</span>
        </div>
      </section>

      {lang !== "en" ? <RecruiterShowcase /> : null}

      {courses && courses.length > 0 ? (
        <section id="cursos" className="portfolio-courses">
          <div className="portfolio-container">
            <Reveal>
              <div className="section-topline">
                <div>
                  <p className="eyebrow">Formación profesional aplicada</p>
                  <h2>
                    Cursos de Especialización<span className="copper-dot">.</span>
                  </h2>
                </div>
                <Link className="text-link" href="/cursos">
                  Ver catálogo completo ({courses.length}) ↗
                </Link>
              </div>
              <p className="courses-section-intro">
                Programas técnicos diseñados para metalurgistas, ingenieros de procesos y operadores
                de plantas concentradoras.
              </p>
            </Reveal>
            <div className="courses-showcase-grid">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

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
                {about.paragraphs.map((paragraph, index) => (
                  <p key={paragraph} className={index === 0 ? "lead-copy" : undefined}>
                    {paragraph}
                  </p>
                ))}
                {about.cta ? (
                  <Link className="text-link" href={lang === "en" ? "/cv" : "/mi-historia"}>
                    {about.cta} <span aria-hidden="true">↗</span>
                  </Link>
                ) : null}
              </div>
            </div>
          </Reveal>
          <dl className="portfolio-stats">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt>
                  {stat.value}
                  <span aria-hidden="true">/</span>
                </dt>
                <dd>{stat.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <ProcessStory story={dict.story} />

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
            {projects.map((project, i) => (
              <Reveal key={project.id}>
                <article className="selected-project">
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
                    <h3>{project.title}</h3>
                    <p>{project.summary}</p>
                    <ul className="portfolio-tags">
                      {project.tags.map((tag) => (
                        <li key={tag}>{tag}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
          <p className="technical-note">{dict.projects.footnote}</p>
        </div>
      </section>

      {dict.career.show && experience.length > 0 ? (
        <section id="trayectoria" className="portfolio-career">
          <div className="portfolio-container career-grid">
            <div className="career-intro">
              <p className="eyebrow">{dict.career.eyebrow}</p>
              <h2>
                <HeadlineBlock headline={dict.career.heading} />
              </h2>
              <p>{dict.career.intro}</p>
              <Link className="text-link" href="/cv">
                {dict.career.cta} ↗
              </Link>
            </div>
            <div>
              {experience.map((item) => (
                <Reveal key={item.id}>
                  <article className="career-entry">
                    <p className="eyebrow">{item.period}</p>
                    <h3>{item.role}</h3>
                    <p className="career-company">{item.company}</p>
                    <p>{item.highlight}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section id="laboratorio" className="portfolio-lab">
        <div className="portfolio-container">
          <Reveal>
            <div className="section-topline">
              <div>
                <p className="eyebrow">{dict.lab.eyebrow}</p>
                <h2>
                  {dict.lab.heading}
                  <span className="copper-dot">.</span>
                </h2>
              </div>
              <p className="lab-intro">{dict.lab.intro}</p>
            </div>
          </Reveal>
          {dict.lab.mode === "links" ? (
            <div className="lab-links">
              {(dict.lab.links ?? []).map((tool) => (
                <Link className="lab-link" key={tool.n} href={`/laboratorio#${tool.href}`}>
                  <span className="eyebrow">{tool.n}</span>
                  <span>
                    <strong>{tool.title}</strong>
                    <small>{tool.detail}</small>
                  </span>
                  <span className="lab-formula" aria-hidden="true">
                    {tool.formula}
                  </span>
                  <span aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          ) : (
            <Link className="portfolio-button primary" href={dict.lab.ctaHref ?? "/laboratorio"}>
              {dict.lab.ctaLabel} ↗
            </Link>
          )}
          <p className="technical-note">{dict.lab.footnote}</p>
        </div>
      </section>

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
