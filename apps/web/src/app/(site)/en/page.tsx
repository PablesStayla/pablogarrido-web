import type { Metadata } from "next";
import { Portfolio } from "@/components/portfolio";
import { getSettings } from "@/lib/data";
import { en } from "@/lib/i18n/en";
import { buildPageMetadata } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
// de una aplicación distinta. Optimizar con invalidación firmada en una etapa posterior.
export const revalidate = 0;

export const metadata: Metadata = buildPageMetadata({
  path: "/en",
  title: "Metallurgical Engineer | CFD & Data",
  absoluteTitle: "Pablo Garrido — Metallurgical Engineer | CFD & Data",
  description:
    "Metallurgical Engineer (UdeC). Experimental research at CODELCO, CFD in OpenFOAM and ANSYS Fluent, process simulation and data analytics.",
  locale: "en_US",
  alternateLocale: ["es_CL"],
  languages: { "es-CL": "/", en: "/en", "x-default": "/" },
});

export default async function EnglishPortfolio() {
  const settings = await getSettings();
  return (
    <Portfolio
      lang="en"
      settings={settings}
      dict={en}
      role={en.hero.role}
      about={en.about}
      projects={en.projects.items ?? []}
    />
  );
}
