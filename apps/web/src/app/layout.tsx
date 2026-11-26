import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource-variable/inter";
import "./globals.css";
import { JsonLd } from "@/components/json-ld";
import { buildAccessibilityInitScript } from "@/lib/accessibility";
import { getSettings } from "@/lib/data";
import { buildRootStructuredData } from "@/lib/seo/structured-data";
import { SITE_URL, trimMetaDescription } from "@/lib/site";
import { buildThemeInitScript } from "@/lib/theme";

export const viewport: Viewport = {
  // Tinte de la barra del navegador en móvil, acorde a la paleta papel/azul.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f9fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const defaultTitle = `${settings.name} — ${settings.title}`;
  const description = trimMetaDescription(settings.tagline);
  return {
    metadataBase: new URL(SITE_URL),
    alternates: { canonical: "/" },
    title: {
      default: defaultTitle,
      template: `%s — ${settings.name}`,
    },
    description,
    keywords: [
      "Ingeniero Civil Metalúrgico",
      "metalurgia",
      "procesamiento de minerales",
      "flotación",
      "hidrometalurgia",
      "Chile",
      "Pablo Garrido",
      "ingeniero de procesos",
      "ingeniero de proyectos",
      "CFD",
      "OpenFOAM",
      "ANSYS Fluent",
      "METSIM",
      "analítica de datos",
    ],
    openGraph: {
      title: defaultTitle,
      description,
      siteName: settings.name,
      type: "website",
      locale: "es_CL",
      alternateLocale: ["en_US"],
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
    },
  };
}

/**
 * Script anti-parpadeo: aplica el tema guardado en `localStorage.theme` antes de hidratar React.
 */
const themeScript = buildThemeInitScript();
/** Script anti-parpadeo: tamaño de texto y reducción de movimiento guardados por el visitante. */
const accessibilityScript = buildAccessibilityInitScript();

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getSettings();
  const jsonLd = buildRootStructuredData(settings);
  // Nonce emitido por el proxy (producción): sin él, la CSP bloquearía estos scripts.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="es-CL" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script inline anti-parpadeo del tema (sin origen externo)
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
        <script
          nonce={nonce}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script inline anti-parpadeo de accesibilidad (sin origen externo)
          dangerouslySetInnerHTML={{ __html: accessibilityScript }}
        />
      </head>
      <body className="bg-bg font-sans text-ink antialiased">
        {children}
        <JsonLd data={jsonLd} nonce={nonce} />
      </body>
    </html>
  );
}
