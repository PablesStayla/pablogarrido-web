import Link from "next/link";
import { chileYear } from "@/lib/chile-time";
import type { SiteSettings } from "@/lib/data";

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-serif text-base text-ink">
            {settings.name}
            <span className="text-accent">.</span>{" "}
            <span className="font-sans text-sm text-muted">{settings.title}</span>
          </p>
          <p className="mt-1">
            {settings.location}
            <span className="block">© {chileYear(new Date())}</span>
          </p>
        </div>

        <nav aria-label="Enlaces del pie" className="flex flex-wrap items-center gap-5">
          <Link href="/" className="transition-colors hover:text-accent">
            Inicio
          </Link>
          <Link href="/proyectos" className="transition-colors hover:text-accent">
            Proyectos / MVPs
          </Link>
          <Link href="/cv" className="transition-colors hover:text-accent">
            CV
          </Link>
          <Link href="/cursos" className="transition-colors hover:text-accent">
            Cursos
          </Link>
          <Link href="/#contacto" className="transition-colors hover:text-accent">
            Contacto
          </Link>
          <a
            href={settings.github}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-accent"
          >
            GitHub
          </a>
          {settings.linkedin ? (
            <a
              href={settings.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-accent"
            >
              LinkedIn
            </a>
          ) : null}
          <Link href="/privacidad" className="transition-colors hover:text-accent">
            Privacidad
          </Link>
        </nav>
      </div>
    </footer>
  );
}
