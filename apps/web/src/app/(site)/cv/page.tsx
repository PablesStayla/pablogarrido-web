import type { Metadata } from "next";
import { CvPrintButton } from "@/components/cv-print-button";
import { ExperienceTimeline } from "@/components/experience-timeline";
import {
  getCertifications,
  getEducation,
  getExperience,
  getLanguages,
  getSettings,
  getSkills,
  type PublicEducation,
  type SiteSettings,
} from "@/lib/data";
import { pageOpenGraph } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
export const revalidate = 0;

const description =
  "Expediente profesional digital, trayectoria, competencias técnicas e investigación de Pablo, Ingeniero Civil Metalúrgico.";

export const metadata: Metadata = {
  title: "CV Profesional",
  alternates: { canonical: "/cv" },
  description,
  openGraph: pageOpenGraph("/cv", "CV Profesional", description),
};

function Block({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`print:break-inside-avoid ${className}`}>
      <h3 className="text-xs font-semibold tracking-[0.2em] text-accent uppercase print:text-slate-900">
        {title}
      </h3>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function githubLabel(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}

function ProfileHeader({ settings }: { settings: SiteSettings }) {
  return (
    <header className="border-b border-line pb-12 print:border-slate-300 print:pb-8">
      <p className="text-xs font-semibold tracking-[0.25em] text-accent uppercase print:text-slate-800">
        Expediente Profesional Digital
      </p>
      <h1 className="mt-4 font-serif text-4xl font-normal tracking-tight md:text-6xl print:text-3xl text-ink print:text-black">
        {settings.name}
        <span className="text-accent print:text-slate-700">.</span>
      </h1>
      <p className="mt-3 font-serif text-2xl text-ink/90 print:text-xl print:text-slate-900">
        {settings.title}
      </p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted print:text-slate-700">
        {settings.location ? <span>📍 {settings.location}</span> : null}
        {settings.email ? (
          <a href={`mailto:${settings.email}`} className="hover:text-accent">
            ✉️ {settings.email}
          </a>
        ) : null}
        {settings.github ? (
          <a href={settings.github} target="_blank" rel="noreferrer" className="hover:text-accent">
            💻 {githubLabel(settings.github)}
          </a>
        ) : null}
        {settings.linkedin ? (
          <a
            href={settings.linkedin}
            target="_blank"
            rel="noreferrer"
            className="hover:text-accent"
          >
            🔗 LinkedIn
          </a>
        ) : null}
      </div>

      <div className="mt-6 max-w-3xl space-y-3 leading-relaxed text-muted text-sm print:text-slate-800">
        <p className="text-base text-ink font-serif print:text-sm">{settings.tagline}</p>
        <p>
          Ingeniero Civil Metalúrgico graduado con Distinción Máxima (UdeC) y candidato a Magíster
          en Ingeniería Metalúrgica. Especializado en dinámica de fluidos computacional (CFD),
          lixiviación, procesamiento mineral y desarrollo de software técnico de alto nivel.
          Experiencia combinada en investigación aplicada de frontera, análisis experimental en
          laboratorio y construcción de soluciones digitales con TypeScript, Python y PostgreSQL.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4" data-print-hide>
        <a
          href="/cv-pablo-garrido.pdf"
          download
          className="inline-flex items-center gap-2 border border-ink bg-ink px-5 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-accent hover:border-accent"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
          <span>Descargar PDF</span>
        </a>
        <CvPrintButton />
      </div>
    </header>
  );
}

function EducationSection({ education }: { education: PublicEducation[] }) {
  return (
    <Block title="Formación Académica">
      <div className="space-y-6">
        {education.map((item) => (
          <div key={item.id} className="border-l-2 border-line/60 pl-4 print:border-slate-300">
            <p className="font-mono text-xs text-muted uppercase print:text-slate-600">
              {item.period}
            </p>
            <h4 className="mt-1 font-serif text-lg font-medium leading-snug text-ink print:text-black">
              {item.degree}
            </h4>
            <p className="mt-0.5 text-sm font-medium text-accent print:text-slate-800">
              {item.school}
            </p>
            {item.note ? (
              <p className="mt-1.5 text-xs leading-relaxed text-muted print:text-slate-700">
                {item.note}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </Block>
  );
}

const TECHNICAL_SPECIALTIES = [
  {
    category: "Ingeniería de Procesos e Hidrometalurgia",
    skills: [
      "Lixiviación de minerales oxidados y humectación",
      "Balances de materia y energía",
      "Cinética química y flotación",
      "Caracterización mineralógica (FRX, DRX, BET)",
      "Modelado termodinámico (HSC Chemistry, METSIM)",
    ],
  },
  {
    category: "Modelamiento CFD y Fenómenos de Transporte",
    skills: [
      "Simulación de minihidrociclones en serie",
      "Flujo capilar y aire atrapado en medios porosos",
      "ANSYS Fluent y OpenFOAM",
      "Mallado poliédrico y prismas de capa límite",
      "Análisis de vortex finder, apex y convergencia",
    ],
  },
  {
    category: "Software, Inteligencia Artificial y Arquitectura",
    skills: [
      "TypeScript y Python para ingeniería",
      "Arquitectura web (Next.js, React, Node.js)",
      "Servidores MCP (Model Context Protocol)",
      "Bases de datos relacionales (PostgreSQL, Drizzle)",
      "APIs RESTful y contenedores Docker",
    ],
  },
  {
    category: "Datos, Analítica y Automatización",
    skills: [
      "Manipulación científica (pandas, NumPy, R)",
      "Visualización y BI (Power BI, Tableau)",
      "Modelamiento numérico (MATLAB / Simulink)",
      "Automatización con Excel avanzado / VBA y SQL",
      "Pipelines analíticos reproducibles",
    ],
  },
];

function GroupedCompetenciesSection() {
  return (
    <Block title="Competencias Técnicas por Especialidad">
      <div className="space-y-6">
        {TECHNICAL_SPECIALTIES.map((spec) => (
          <div key={spec.category} className="space-y-2">
            <h4 className="text-xs font-semibold text-ink print:text-black">{spec.category}</h4>
            <ul className="space-y-1 pl-1">
              {spec.skills.map((skill) => (
                <li
                  key={skill}
                  className="flex items-start gap-2 text-xs text-muted print:text-slate-700"
                >
                  <span
                    aria-hidden
                    className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent print:bg-slate-500"
                  />
                  <span>{skill}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Block>
  );
}

function SoftwareSkillsSection({ software }: { software: string[] }) {
  return (
    <Block title="Software y Herramientas">
      <ul className="flex flex-wrap gap-1.5">
        {software.map((tool) => (
          <li
            key={tool}
            className="border border-line bg-surface/30 px-2.5 py-1 font-mono text-xs text-muted print:border-slate-300 print:text-slate-800"
          >
            {tool}
          </li>
        ))}
      </ul>
    </Block>
  );
}

function CertificationsSection({ certifications }: { certifications: string[] }) {
  return (
    <Block title="Certificaciones y Formación">
      <ul className="space-y-2.5 text-xs text-muted print:text-slate-700">
        {certifications.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span aria-hidden className="mt-1.5 h-px w-3 shrink-0 bg-accent print:bg-slate-400" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </Block>
  );
}

function LanguagesSection({ languages }: { languages: { name: string; level: string }[] }) {
  return (
    <Block title="Idiomas">
      <ul className="space-y-2 text-xs text-muted print:text-slate-700">
        {languages.map((language) => (
          <li
            key={language.name}
            className="flex justify-between gap-4 border-b border-line/40 pb-1.5 print:border-slate-200"
          >
            <span className="font-medium text-ink print:text-black">{language.name}</span>
            <span>{language.level}</span>
          </li>
        ))}
      </ul>
    </Block>
  );
}

export default async function CvPage() {
  const [settings, experience, education, certifications, skills, languages] = await Promise.all([
    getSettings(),
    getExperience(),
    getEducation(),
    getCertifications(),
    getSkills(),
    getLanguages(),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 md:py-24 print:py-4 print:px-0">
      <ProfileHeader settings={settings} />

      <div className="mt-12 grid gap-14 lg:grid-cols-[1.65fr_1fr] print:grid-cols-1 print:gap-8">
        {/* Columna Principal: Experiencia y Educación */}
        <div className="space-y-14 print:space-y-8">
          <Block title="Experiencia Laboral Detallada">
            <ExperienceTimeline items={experience} />
          </Block>

          <EducationSection education={education} />
        </div>

        {/* Columna Lateral: Competencias agrupadas, Software, Certificaciones, Idiomas */}
        <div className="space-y-12 print:space-y-8">
          <GroupedCompetenciesSection />

          <SoftwareSkillsSection software={skills.software} />

          <CertificationsSection certifications={certifications} />

          <LanguagesSection languages={languages} />
        </div>
      </div>

      <footer className="mt-16 border-t border-line pt-6 text-xs text-muted print:border-slate-300 print:mt-8">
        <p>
          Referencias profesionales, certificados de grado y cartas de recomendación disponibles a
          solicitud.
        </p>
      </footer>
    </div>
  );
}
