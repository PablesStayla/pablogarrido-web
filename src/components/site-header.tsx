"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { openCommandPalette } from "@/components/command-palette";
import { Icon, icons } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";

export function SiteHeader({ name }: { name: string }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const mobileNavigation = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    mobileNavigation.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileMenuOpen(false);
      mobileMenuButton.current?.focus();
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [mobileMenuOpen]);
  const english = pathname === "/en";
  const dict = english ? en : es;
  const links = [
    { href: "/", label: dict.nav.home },
    { href: "/cursos", label: dict.nav.courses },
    { href: "/laboratorio", label: dict.nav.laboratory },
    { href: "/proyectos", label: dict.nav.projects },
    { href: "/cv", label: dict.nav.cv },
    ...(!english ? [{ href: "/indicadores-mineros", label: "Datos abiertos" }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 md:px-12">
        <Link
          href={english ? "/en" : "/"}
          className="shrink-0 whitespace-nowrap font-serif text-lg font-semibold tracking-tight transition-colors hover:text-accent sm:text-xl"
        >
          {name}
          <span className="text-accent">.</span>
        </Link>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4 lg:gap-6">
          <nav className="hidden items-center gap-5 text-sm font-medium lg:flex xl:gap-6">
            {links.map((link) => {
              const href = english && link.href === "/" ? "/en" : link.href;
              const active = link.href === "/" ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={link.href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`site-nav-link shrink-0 whitespace-nowrap transition-colors hover:text-accent ${
                    active ? "font-semibold text-accent" : "text-muted"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5 lg:border-l lg:border-line lg:pl-4">
            <nav
              aria-label={english ? "Language" : "Idioma"}
              className="inline-flex h-9 shrink-0 items-center gap-0.5 rounded-md border border-line bg-surface p-0.5"
            >
              {english ? (
                <Link
                  href="/"
                  hrefLang="es"
                  aria-label="ES — cambiar a español"
                  title="Cambiar a español"
                  className="inline-flex h-7 items-center rounded-[4px] px-2 text-[11px] font-semibold tracking-wider text-muted transition-colors hover:text-ink"
                >
                  ES
                </Link>
              ) : (
                <span
                  aria-current="true"
                  className="inline-flex h-7 items-center rounded-[4px] bg-ink px-2 text-[11px] font-semibold tracking-wider text-bg shadow-xs"
                >
                  ES
                </span>
              )}
              {english ? (
                <span
                  aria-current="true"
                  className="inline-flex h-7 items-center rounded-[4px] bg-ink px-2 text-[11px] font-semibold tracking-wider text-bg shadow-xs"
                >
                  EN
                </span>
              ) : (
                <Link
                  href="/en"
                  hrefLang="en"
                  aria-label="EN — switch to English"
                  title="Switch to English"
                  className="inline-flex h-7 items-center rounded-[4px] px-2 text-[11px] font-semibold tracking-wider text-muted transition-colors hover:text-ink"
                >
                  EN
                </Link>
              )}
            </nav>

            <button
              type="button"
              onClick={openCommandPalette}
              aria-label={dict.nav.search}
              title={dict.nav.search}
              className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-accent"
            >
              <Icon path={icons.search} className="size-4" />
            </button>

            <ThemeToggle english={english} />

            <a
              href={english ? "/en#contacto" : "/#contacto"}
              className="hidden h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-accent bg-accent/5 px-4 text-xs font-semibold tracking-wider text-accent uppercase transition-all hover:bg-accent hover:text-bg lg:inline-flex"
            >
              {dict.nav.contact}
            </a>
          </div>

          {/* Menú móvil */}
          <button
            ref={mobileMenuButton}
            type="button"
            onClick={() => setMobileMenuOpen((value) => !value)}
            aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-controls="site-mobile-navigation"
            aria-expanded={mobileMenuOpen}
            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-accent lg:hidden"
          >
            <Icon path={icons.menu} />
          </button>
        </div>
      </div>
      <nav
        ref={mobileNavigation}
        id="site-mobile-navigation"
        aria-label="Navegación principal móvil"
        className={mobileMenuOpen ? "mobile-nav-panel lg:hidden" : "hidden"}
      >
        <div className="mx-auto max-w-7xl px-5 py-3">
          {links.map((link) => {
            const href = english && link.href === "/" ? "/en" : link.href;
            const active = link.href === "/" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={link.href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={active ? "page" : undefined}
                className={active ? "mobile-nav-link mobile-nav-link-active" : "mobile-nav-link"}
              >
                {link.label} <span aria-hidden="true">↗</span>
              </Link>
            );
          })}
          <a
            className="mobile-nav-link mobile-nav-contact"
            href={english ? "/en#contacto" : "/#contacto"}
            onClick={() => setMobileMenuOpen(false)}
          >
            {dict.nav.contact} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </nav>
    </header>
  );
}
