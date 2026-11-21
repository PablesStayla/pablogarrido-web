import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource-variable/inter";
import "./globals.css";
import { getDb } from "@/db";
import { buildThemeInitScript } from "@/lib/theme";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "Panel PEGM", template: "%s | Panel PEGM" },
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf9f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1116" },
  ],
};

/**
 * Script anti-parpadeo: aplica tema y densidad guardados antes de hidratar.
 * El panel comparte la clave `theme` del sitio público, pero no su origen.
 */
const themeScript = buildThemeInitScript({ includeAdminDensity: true });

export default async function AdminRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Solo el panel inicia usuarios y contenido semilla, antes del primer login.
  // Un fallo de BD no debe tumbar el panel entero (login sigue renderizando).
  try {
    await getDb();
  } catch (error) {
    console.error(
      "[pegm] getDb: no se pudo conectar/sembrar la base de datos; se continúa sin seed inicial.",
      error,
    );
  }
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="es-CL" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script inline anti-parpadeo (sin origen externo)
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body className="bg-bg font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
