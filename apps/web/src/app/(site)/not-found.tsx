import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 · Página no encontrada",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="portfolio-container py-20 md:py-28">
      <p className="eyebrow text-accent">Error 404 / Fuera de rumbo</p>
      <h1 className="mt-6 font-serif text-[clamp(72px,16vw,160px)] leading-none font-medium tracking-tight text-ink">
        4<span className="text-accent">0</span>4<span className="copper-dot">.</span>
      </h1>
      <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
        Esta veta no conduce a ningún yacimiento conocido. Es posible que el enlace haya cambiado o
        que la página ya no exista.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/" className="portfolio-button primary">
          Volver al inicio
        </Link>
        <Link href="/laboratorio" className="portfolio-button outline">
          Ir al laboratorio
        </Link>
      </div>
      <nav aria-label="Rutas sugeridas" className="mt-12 border-t border-line pt-6">
        <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">
          Rutas sugeridas
        </p>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <li>
            <Link href="/proyectos" className="text-link">
              Proyectos
            </Link>
          </li>
          <li>
            <Link href="/casos/cartografia-minera" className="text-link">
              Cartografía minera
            </Link>
          </li>
          <li>
            <Link href="/indicadores-mineros" className="text-link">
              Datos abiertos
            </Link>
          </li>
          <li>
            <Link href="/cv" className="text-link">
              CV
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}
