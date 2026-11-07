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
): NonNullable<Metadata["openGraph"]> {
  return {
    type: "website",
    locale: "es_CL",
    siteName: site.name,
    url: path,
    title: `${title} — ${site.name}`,
    description,
  };
}
