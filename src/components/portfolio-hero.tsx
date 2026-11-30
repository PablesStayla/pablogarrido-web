import Image from "next/image";
import Link from "next/link";
import { HeadlineBlock, MetaParts } from "@/components/portfolio-text";
import type { Dictionary } from "@/lib/i18n/es";

export function HeroSection({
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
          <p className="hero-role-banner">
            <MetaParts text={role} />
          </p>
          <p className="hero-manifesto">
            <HeadlineBlock headline={hero.manifesto} />
          </p>
          <p className="hero-description">{hero.description}</p>
          <HeroCredentials label={hero.credentialsLabel} items={hero.credentials} />
          <HeroActions
            contactId={contactId}
            contactCta={hero.contactCta}
            downloadCta={hero.downloadCta}
          />
          <Link className="text-link hero-projects-link" href="/proyectos">
            {projectsCta}
          </Link>
          <p className="hero-location">{hero.location}</p>
        </div>
        <HeroPortrait alt={hero.portraitAlt} />
      </div>
    </section>
  );
}

function HeroCredentials({ label, items }: { label: string; items: string[] }) {
  return (
    <ul className="hero-credentials" aria-label={label}>
      {items.map((credential) => (
        <li key={credential}>
          <MetaParts text={credential} />
        </li>
      ))}
    </ul>
  );
}

function HeroActions({
  contactId,
  contactCta,
  downloadCta,
}: {
  contactId: string;
  contactCta: string;
  downloadCta: string;
}) {
  return (
    <div className="hero-actions">
      <Link className="portfolio-button primary" href={`#${contactId}`}>
        {contactCta}
      </Link>
      <a className="portfolio-button outline" href="/cv-pablo-garrido.pdf" download>
        {downloadCta}
      </a>
    </div>
  );
}

function HeroPortrait({ alt }: { alt: string }) {
  return (
    <div className="hero-portrait-card">
      <div className="hero-portrait-media">
        <Image
          src="/pablo-garrido-sin-reflejo.webp"
          width={1254}
          height={1254}
          alt={alt}
          priority
          fetchPriority="high"
          sizes="(max-width: 640px) 384px, 420px"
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
  );
}
