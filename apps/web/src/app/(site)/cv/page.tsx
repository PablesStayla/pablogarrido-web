import { ArrowDown, Download } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { CvComplementarySection } from "@/components/cv-complementary-section";
import { CvPrintButton } from "@/components/cv-print-button";
import { ExperienceTimeline } from "@/components/experience-timeline";
import { JsonLd } from "@/components/json-ld";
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
import { buildProfilePageJsonLd } from "@/lib/seo/structured-data";
import { buildPageMetadata } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
export const revalidate = 0;

const description =
  "CV profesional de Pablo Garrido, Ingeniero Civil Metalúrgico (UdeC): trayectoria en CODELCO, simulación CFD, hidrometalurgia, analítica de datos y actividades complementarias.";

export const metadata: Metadata = buildPageMetadata({
  path: "/cv",
  title: "CV Profesional",
  description,
});

function Block({
  title,
  id,
  children,
  className = "",
}: {
  title: string;
  /** Ancla estable: el asistente enlaza a estas secciones como fuente (/cv#…). */
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`print:break-inside-avoid ${className}`}>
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

function ProfileContactMeta({ settings }: { settings: SiteSettings }) {
  const parts: { id: string; node: React.ReactNode }[] = [];
  if (settings.location) parts.push({ id: "loc", node: <span>{settings.location}</span> });
  if (settings.email) {
    parts.push({
      id: "email",
      node: (
        <a href={`mailto:${settings.email}`} className="hover:text-accent">
          {settings.email}
        </a>
      ),
    });
  }
  if (settings.github) {
    parts.push({
      id: "gh",
      node: (
        <a href={settings.github} target="_blank" rel="noreferrer" className="hover:text-accent">
          {githubLabel(settings.github)}
        </a>
      ),
    });
  }
  if (settings.linkedin) {
    parts.push({
      id: "li",
      node: (
        <a href={settings.linkedin} target="_blank" rel="noreferrer" className="hover:text-accent">
          LinkedIn
        </a>
      ),
    });
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-xs text-muted print:text-slate-700">
      {parts.map((part) => (
        <span key={part.id}>{part.node}</span>
      ))}
    </div>
  );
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
      <ProfileContactMeta settings={settings} />

      <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted print:text-slate-800">
        Ingeniero Civil Metalúrgico titulado con Distinción Máxima (UdeC). Especializado en
        procesamiento de grandes volúmenes de datos, simulación CFD, hidrometalurgia, automatización
        e integración de Inteligencia Artificial (Python/pandas, SQL, TypeScript, R, flujos RAG,
        servidores MCP, Power BI, Tableau y QGIS).
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-3" data-print-hide>
        <a
          href="/cv-pablo-garrido.pdf"
          download
          className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-2 border border-ink bg-ink px-5 py-2.5 text-sm font-medium text-bg transition-colors hover:bg-accent hover:border-accent"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Descargar PDF</span>
        </a>
        <CvPrintButton />
        <a
          href="#complementarias"
          className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-2 border border-line px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink"
        >
          <span>Actividades complementarias</span>
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </header>
  );
}

function EducationSection({ education }: { education: PublicEducation[] }) {
  return (
    <Block id="formacion" title="Formación Académica">
      <div className="space-y-6">
        {education.map((item) => (
          <div
            key={item.id}
            className="border-t border-line/60 pt-4 first:border-t-0 first:pt-0 print:border-slate-300"
          >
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
    category: "Programación y grandes datos (Big Data / ETL)",
    skills: [
      "Python (pandas, scikit-learn), SQL, R, TypeScript, VBA y MATLAB/Octave",
      "Limpieza, cruce de bases de datos y modelos predictivos",
      "Pipelines analíticos reproducibles y trazables",
    ],
  },
  {
    category: "BI, análisis geoespacial (QGIS) y productividad",
    skills: [
      "Power BI, Tableau y diseño de dashboards ejecutivos de KPIs",
      "QGIS: procesamiento de datos espaciales, capas y cartografía",
      "Excel avanzado / macros VBA, MS Project y documentación ejecutiva",
    ],
  },
  {
    category: "IA aplicada y automatización",
    skills: [
      "Integración programática de modelos mediante APIs y agentes",
      "Flujos RAG y servidores Model Context Protocol (MCP)",
      "Arquitectura web técnica (Next.js, React, PostgreSQL)",
    ],
  },
  {
    category: "Modelamiento numérico CFD y procesos metalúrgicos",
    skills: [
      "ANSYS Fluent, OpenFOAM, HSC Chemistry y METSIM",
      "Hidrometalurgia, lixiviación de oxidados y caracterización FRX/DRX/BET",
      "Validación numérica ASME V&V, GCI y análisis paramétrico",
    ],
  },
  {
    category: "Calidad y mejora continua",
    skills: [
      "Lean Six Sigma, Diseño de Experimentos (DOE) y Minitab",
      "Validación de datos, revisión QA y evaluación de modelos",
      "Documentación técnica auditable",
    ],
  },
];

function GroupedCompetenciesSection() {
  return (
    <Block id="competencias" title="Competencias Técnicas por Especialidad">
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
                  <span aria-hidden="true" className="text-accent print:text-slate-500">
                    —
                  </span>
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
    <Block id="herramientas" title="Software y Herramientas">
      <p className="font-mono text-xs leading-relaxed text-muted print:text-slate-800">
        {software.join(", ")}.
      </p>
    </Block>
  );
}

function CertificationsSection({ certifications }: { certifications: string[] }) {
  return (
    <Block id="certificaciones" title="Certificaciones y Formación">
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
    <Block id="idiomas" title="Idiomas">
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
  const [settings, experience, education, certifications, skills, languages, reqHeaders] =
    await Promise.all([
      getSettings(),
      getExperience(),
      getEducation(),
      getCertifications(),
      getSkills(),
      getLanguages(),
      headers(),
    ]);
  const nonce = reqHeaders.get("x-nonce") ?? undefined;

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 md:py-24 print:py-4 print:px-0">
      <JsonLd data={buildProfilePageJsonLd(settings)} nonce={nonce} />
      <ProfileHeader settings={settings} />

      <div className="mt-12 grid gap-14 lg:grid-cols-[1.6fr_1fr] print:grid-cols-1 print:gap-8">
        {/* Columna Principal: Experiencia */}
        <div>
          <Block id="experiencia" title="Experiencia Profesional e Investigación">
            <ExperienceTimeline items={experience} />
          </Block>
        </div>

        {/* Columna Lateral: Competencias, Software e Idiomas */}
        <div className="space-y-12 print:space-y-8">
          <GroupedCompetenciesSection />

          <SoftwareSkillsSection software={skills.software} />

          <LanguagesSection languages={languages} />
        </div>
      </div>

      {/* Bloque balanceado: Formación Académica + Certificaciones */}
      <div className="mt-14 grid gap-12 border-t border-line pt-12 md:grid-cols-2 print:mt-8 print:grid-cols-1 print:gap-8 print:border-slate-300 print:pt-6">
        <EducationSection education={education} />
        <CertificationsSection certifications={certifications} />
      </div>

      <CvComplementarySection />

      <footer className="mt-16 border-t border-line pt-6 text-xs text-muted print:border-slate-300 print:mt-8">
        <p>
          Referencias académicas (Departamento de Ingeniería Metalúrgica, UdeC), certificados de
          grado y constancias disponibles a solicitud.
        </p>
      </footer>
    </div>
  );
}
