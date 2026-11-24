import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 · Vista no encontrada",
  robots: { index: false, follow: false },
};

export default function AdminNotFound() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-20 md:py-28">
      <p className="eyebrow text-accent">Panel PEGM · Error 404</p>
      <h1 className="mt-6 font-serif text-[clamp(64px,14vw,128px)] leading-none font-medium tracking-tight text-ink">
        4<span className="text-accent">0</span>4<span className="brand-dot">.</span>
      </h1>
      <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
        La ruta administrativa que buscas no existe o fue movida dentro del panel.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/admin" className="portfolio-button primary">
          Ir al resumen
        </Link>
        <Link href="/admin/login" className="portfolio-button outline">
          Iniciar sesión
        </Link>
      </div>
    </main>
  );
}
