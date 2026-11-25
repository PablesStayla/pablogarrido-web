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

function HeroSection({
  hero,
  role,
  contactId,
  projectsCta,
}: {
  hero: Dictionary["hero"];
  role: string;
  contactId: string;
  projectsCta: string;
}) {
  return (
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
          <ul className="hero-credentials" aria-label={hero.credentialsLabel}>
            {hero.credentials.map((credential) => (
              <li key={credential}>{credential}</li>
            ))}
          </ul>
          <div className="hero-actions">
            <Link className="portfolio-button primary" href={`#${contactId}`}>
              {hero.contactCta} <span aria-hidden="true">→</span>
            </Link>
            <a className="portfolio-button outline" href="/cv-pablo-garrido.pdf" download>
              {hero.downloadCta} <span aria-hidden="true">↓</span>
            </a>
          </div>
          <Link className="text-link hero-projects-link" href="/proyectos">
            {projectsCta} <span aria-hidden="true">↗</span>
          </Link>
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
  );
}

function SpecialtiesBlock({
  specialties,
}: {
  specialties: NonNullable<Dictionary["specialties"]>;
}) {
  return (
    <section id="especialidades" className="border-t border-line py-20">
      <div className="portfolio-container">
        <Reveal>
          <p className="eyebrow">{specialties.eyebrow}</p>
          <div className="mt-4 mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 className="font-serif text-3xl font-normal tracking-tight text-ink md:text-4xl">
              <HeadlineBlock headline={specialties.heading} />
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted">{specialties.intro}</p>
          </div>
        </Reveal>

        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {specialties.items.map((spec, index) => (
            <Reveal key={spec.title}>
              <div className="border-t border-line pt-6">
                <span className="font-mono text-xs text-accent">0{index + 1}</span>
                <h3 className="mt-2 font-serif text-xl font-medium text-ink">{spec.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted">{spec.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProjectArtGraphic({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="mineral-grains">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="cyclone-art">
        <i />
        <i />
      </div>
    );
  }
  return (
    <div className="data-art">
      <span>input</span>
      <span>model</span>
      <span>insight ↗</span>
    </div>
  );
}

function ProjectCard({
  project,
  index,
  artFootnote,
  openLabel,
}: {
  project: FeaturedProject;
  index: number;
  artFootnote: string;
  openLabel: string;
}) {
  return (
    <Reveal>
      <article className="selected-project">
        <div className="selected-project-body">
          <div className={`project-art project-art-${index}`} aria-hidden="true">
            <span className="art-index">0{index + 1}</span>
            <ProjectArtGraphic index={index} />
            <span className="art-footnote">{artFootnote}</span>
          </div>
          <div className="project-details">
            <p className="eyebrow">{project.meta}</p>
            <h3>
              <Link className="project-link" href={project.href}>
                {project.title}
              </Link>
            </h3>
            <p>{project.summary}</p>
            {project.outcome ? <p className="project-outcome">{project.outcome}</p> : null}
            <ul className="portfolio-tags">
              {project.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <span className="project-open" aria-hidden="true">
              {openLabel} ↗
            </span>
          </div>
        </div>
      </article>
    </Reveal>
  );
}

function SelectedProjectsSection({
  projects,
  projectsDict,
}: {
  projects: FeaturedProject[];
  projectsDict: Dictionary["projects"];
}) {
  return (
    <section id={projectsDict.anchor} className="portfolio-projects">
      <div className="portfolio-container">
        <Reveal>
          <div className="section-topline">
            <div>
              <p className="eyebrow">{projectsDict.eyebrow}</p>
              <h2>
                <HeadlineBlock headline={projectsDict.heading} />
              </h2>
            </div>
            <Link className="text-link" href="/proyectos">
              {projectsDict.ctaAll} ↗
            </Link>
          </div>
        </Reveal>
        <div className="selected-projects">
          {projects.length === 0 ? (
            <p className="portfolio-empty">{projectsDict.empty}</p>
          ) : (
            projects.map((project, i) => (
              <ProjectCard
                key={project.id}
                project={project}
                index={i}
                artFootnote={projectsDict.artFootnotes[i] ?? projectsDict.artFootnotes[0]}
                openLabel={projectsDict.open}
              />
            ))
          )}
        </div>
        {projects.length > 0 ? <p className="technical-note">{projectsDict.footnote}</p> : null}
      </div>
    </section>
  );
}

function AboutSectionBlock({ about }: { about: AboutSection }) {
  return (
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
  );
}

function TrajectorySection({
  experience,
  career,
}: {
  experience: Array<{ id: number; period: string; role: string; company: string }>;
  career: Dictionary["career"];
}) {
  if (experience.length === 0) return null;
  return (
    <section id="trayectoria" aria-label={career.eyebrow} className="border-t border-line">
      <div className="portfolio-container trajectory">
        <div className="trajectory-head">
          <p className="eyebrow">{career.eyebrow}</p>
          <Link className="text-link" href="/cv">
            {career.cta} <span aria-hidden="true">↗</span>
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
  );
}

function ContactSection({
  settings,
  contact,
}: {
  settings: SiteSettings;
  contact: Dictionary["contact"];
}) {
  return (
    <section id={contact.id} className="portfolio-contact">
      <div className="portfolio-container contact-grid">
        <div>
          <p className="eyebrow">{contact.eyebrow}</p>
          <h2>
            <HeadlineBlock headline={contact.heading} />
          </h2>
          <p>{contact.intro}</p>
          <a className="contact-email" href={`mailto:${settings.email}`}>
            {settings.email} <span aria-hidden="true">↗</span>
          </a>
          <div className="contact-links">
            <Link href="/cv">{contact.cvLabel}</Link>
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
          <h3>{contact.panelHeading}</h3>
          {contact.useForm ? (
            <ContactForm />
          ) : (
            <>
              <p>{contact.panelIntro}</p>
              <a
                className="portfolio-button primary mt-6"
                href={`mailto:${settings.email}?subject=${encodeURIComponent(
                  contact.ctaSubject ?? "",
                )}`}
              >
                {contact.ctaLabel} ↗
              </a>
            </>
          )}
        </div>
      </div>
    </section>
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
 * Portada mínima orientada a quién decide contratar: identidad, especialidades,
 * trabajo destacado con evidencia, una línea de trayectoria y contacto.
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
  return (
    <div className="portfolio" lang={lang}>
      <HeroSection
        hero={dict.hero}
        role={role}
        contactId={dict.contact.id}
        projectsCta={dict.projects.ctaAll}
      />

      {dict.specialties ? <SpecialtiesBlock specialties={dict.specialties} /> : null}

      <SelectedProjectsSection projects={projects} projectsDict={dict.projects} />

      <AboutSectionBlock about={about} />

      <TrajectorySection experience={experience} career={dict.career} />

      <ContactSection settings={settings} contact={dict.contact} />
    </div>
  );
}
