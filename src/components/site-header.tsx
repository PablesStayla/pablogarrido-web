"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CartLink } from "@/components/cart/cart-link";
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
      <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-5 py-3 sm:flex-nowrap sm:py-0 md:px-12">
        <Link
          href={english ? "/en" : "/"}
          className="font-serif text-xl tracking-tight transition-colors hover:text-accent font-semibold"
        >
          {name}
          <span className="brand-dot">.</span>
        </Link>

        <div className="ml-auto flex items-center gap-3 sm:gap-6">
          <nav className="hidden items-center gap-6 text-sm lg:flex font-medium">
            {links.map((link) => {
              const href = english && link.href === "/" ? "/en" : link.href;
              const active = link.href === "/" ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={link.href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`transition-colors hover:text-accent ${
                    active ? "text-accent font-semibold" : "text-muted"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 border-l border-line pl-4">
            <Link
              href={english ? "/" : "/en"}
              hrefLang={english ? "es" : "en"}
              aria-label={english ? "ES — cambiar a español" : "EN — switch to English"}
              className="inline-flex min-h-11 items-center px-1 text-xs font-semibold text-muted hover:text-accent"
            >
              {english ? "ES" : "EN"}
            </Link>

            <button
              type="button"
              onClick={openCommandPalette}
              aria-label={dict.nav.search}
              className="flex size-11 items-center justify-center rounded border border-line text-muted transition-colors hover:border-accent hover:text-accent"
            >
              <Icon path={icons.search} />
            </button>

            <ThemeToggle />

            <CartLink />

            <a
              href="/cv-pablo-garrido.pdf"
              download
              className="hidden min-h-11 items-center gap-1.5 rounded-sm border border-line px-3.5 text-xs font-semibold tracking-wider text-ink uppercase transition-colors hover:border-accent hover:text-accent lg:inline-flex"
            >
              CV <span aria-hidden="true">↓</span>
            </a>

            <a
              href={english ? "/en#contacto" : "/#contacto"}
              className="hidden min-h-11 items-center gap-1 rounded-sm border border-accent bg-accent/5 px-4 text-xs font-semibold tracking-wider text-accent uppercase transition-colors hover:bg-accent hover:text-bg lg:inline-flex"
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
            className="flex size-11 items-center justify-center border border-line text-muted transition-colors hover:border-accent hover:text-accent lg:hidden"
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
            className="mobile-nav-link"
            href="/cv-pablo-garrido.pdf"
            download
            onClick={() => setMobileMenuOpen(false)}
          >
            {dict.hero.downloadCta} <span aria-hidden="true">↓</span>
          </a>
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
