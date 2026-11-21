import type { Metadata } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource-variable/inter";
import "./globals.css";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "Panel PEGM", template: "%s | Panel PEGM" },
  robots: { index: false, follow: false, nocache: true },
};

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
  return (
    <html lang="es-CL" suppressHydrationWarning>
      <body className="bg-bg font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
