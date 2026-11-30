import type { Metadata } from "next";
import { site } from "@/lib/content";

/**
 * URL pública del sitio, compartida por sitemap, robots, metadataBase y el
 * JSON-LD. En producción definir NEXT_PUBLIC_SITE_URL (ver DEPLOY.md);
 * sin ella se usa el valor de desarrollo.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

export const SEO_DEFAULT_DESCRIPTION =
  "Procesos, simulación CFD y analítica de datos en minería y metalurgia. Explora proyectos, simuladores interactivos, CV y cursos de Pablo Garrido.";

/** Normaliza espacios y recorta descripciones largas en límite de palabra para snippets óptimos (≤160 caracteres). */
export function trimMetaDescription(text: string, maxLength = 158): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  const slice = normalized.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const boundary = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${boundary.replace(/[.,;:\s]+$/, "")}…`;
}

/**
 * Open Graph de una página interna. Next.js fusiona `openGraph` de forma
 * superficial: una página que no lo define hereda el de la portada (og:url
 * "/" y su título), y al compartirla en redes parece la portada. La imagen no
 * se fija aquí: la aportan los `opengraph-image.tsx` (raíz o de la ruta).
 */
export function pageOpenGraph(
  path: string,
  title: string,
  description: string,
  locale: "es_CL" | "en_US" = "es_CL",
): NonNullable<Metadata["openGraph"]> {
  return {
    type: "website",
    locale,
    siteName: site.name,
    url: path,
    title: `${title} — ${site.name}`,
    description,
  };
}

/** Tarjeta Twitter / X consistente para páginas internas (la imagen se resuelve vía opengraph-image.tsx). */
export function pageTwitter(title: string, description: string): NonNullable<Metadata["twitter"]> {
  return {
    card: "summary_large_image",
    title: `${title} — ${site.name}`,
    description,
  };
}

export const ROBOTS_DISALLOW_PATHS = [
  "/admin",
  "/api/",
  "/monitoring",
  "/carrito",
  "/cursos/gracias",
] as const;

export interface PageMetadataOptions {
  path: string;
  title: string;
  description: string;
  locale?: "es_CL" | "en_US";
  alternateLocale?: string[];
  absoluteTitle?: string;
  languages?: Record<string, string>;
  robots?: Metadata["robots"];
  /** Marca rutas que tienen su propio `opengraph-image.tsx` (evita pisar la imagen dinámica de la ruta). */
  hasRouteOgImage?: boolean;
}

const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${site.name} — ${site.title}`,
};

function buildOpenGraph(
  options: PageMetadataOptions,
  description: string,
): NonNullable<Metadata["openGraph"]> {
  const openGraph = pageOpenGraph(
    options.path,
    options.title,
    description,
    options.locale ?? "es_CL",
  );
  if (options.alternateLocale?.length) {
    openGraph.alternateLocale = options.alternateLocale;
  }
  if (!options.hasRouteOgImage) {
    openGraph.images = [DEFAULT_OG_IMAGE];
  }
  return openGraph;
}

function buildTwitter(
  options: PageMetadataOptions,
  description: string,
): NonNullable<Metadata["twitter"]> {
  const twitter = pageTwitter(options.title, description);
  if (!options.hasRouteOgImage) {
    twitter.images = [DEFAULT_OG_IMAGE.url];
  }
  return twitter;
}

function buildAlternates(options: PageMetadataOptions): NonNullable<Metadata["alternates"]> {
  if (!options.languages) return { canonical: options.path };
  return { canonical: options.path, languages: options.languages };
}

/** Construye metadatos SEO completos (canonical, Open Graph y Twitter Card) para una ruta pública. */
export function buildPageMetadata(options: PageMetadataOptions): Metadata {
  const description = trimMetaDescription(options.description);
  const title = options.absoluteTitle ? { absolute: options.absoluteTitle } : options.title;
  const meta: Metadata = {
    title,
    description,
    alternates: buildAlternates(options),
    openGraph: buildOpenGraph(options, description),
    twitter: buildTwitter(options, description),
  };
  if (options.robots) meta.robots = options.robots;
  return meta;
}

// Los tokens de Google Search Console son base64url (~43 caracteres). Se valida
// el formato para no emitir en el <head> un valor pegado con comillas o espacios.
const VERIFICATION_TOKEN = /^[A-Za-z0-9_-]{10,128}$/;

/**
 * `<meta name="google-site-verification">` desde GOOGLE_SITE_VERIFICATION.
 * Sin variable (o con un valor inválido) no se emite nada: el token vive en
 * Vercel, no en git, y rotarlo no requiere desplegar código.
 */
export function siteVerification(
  token: string | undefined = process.env.GOOGLE_SITE_VERIFICATION,
): Metadata["verification"] {
  const value = token?.trim() ?? "";
  return VERIFICATION_TOKEN.test(value) ? { google: value } : undefined;
}
