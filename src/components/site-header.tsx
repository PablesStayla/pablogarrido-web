"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AccessibilityOptions, AccessibilityPanel } from "@/components/accessibility-panel";
import { CartLink } from "@/components/cart/cart-link";
import { openCommandPalette, preloadCommandPalette } from "@/components/command-palette-trigger";
import { Icon, icons } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";

type NavLinkItem = { href: string; label: string; active: boolean };

function isNavLinkActive(baseHref: string, resolvedHref: string, pathname: string): boolean {
  if (baseHref.includes("#contacto")) return false;
  return baseHref === "/" ? pathname === resolvedHref : pathname.startsWith(resolvedHref);
}

function buildNavLinks(english: boolean, pathname: string): NavLinkItem[] {
  const dict = english ? en : es;
  const raw = [
    { base: "/", label: dict.nav.home },
    { base: "/proyectos", label: dict.nav.projects },
    { base: "/cv", label: dict.nav.cv },
    { base: "/cursos", label: dict.nav.courses },
    { base: english ? "/en#contacto" : "/#contacto", label: dict.nav.contact },
  ];
  return raw.map(({ base, label }) => {
    const href = english && base === "/" ? "/en" : base;
    return { href, label, active: isNavLinkActive(base, href, pathname) };
  });
}

function DesktopNav({ links }: { links: NavLinkItem[] }) {
  return (
    <nav
      aria-label="Navegación principal"
      className="hidden items-center gap-6 text-sm font-medium lg:flex"
    >
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={link.active ? "page" : undefined}
          className={`transition-colors hover:text-accent ${
            link.active ? "font-semibold text-accent" : "text-muted"
          }`}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

function LocaleSwitchLink({ english }: { english: boolean }) {
  const target = english
    ? { href: "/", hrefLang: "es", ariaLabel: "ES — cambiar a español", code: "ES" }
    : { href: "/en", hrefLang: "en", ariaLabel: "EN — switch to English", code: "EN" };
  return (
    <Link
      href={target.href}
      hrefLang={target.hrefLang}
      aria-label={target.ariaLabel}
      className="inline-flex min-h-11 min-w-9 items-center justify-center px-1 text-xs font-semibold text-muted hover:text-accent"
    >
      {target.code}
    </Link>
  );
}

function HeaderActions({ english }: { english: boolean }) {
  const dict = english ? en : es;
  const contactHref = english ? "/en#contacto" : "/#contacto";
  return (
    <div className="flex items-center gap-3 border-l border-line pl-4">
      <LocaleSwitchLink english={english} />
      <button
        type="button"
        onClick={openCommandPalette}
        onMouseEnter={preloadCommandPalette}
        onFocus={preloadCommandPalette}
        aria-label={dict.nav.search}
        className="flex size-11 items-center justify-center rounded border border-line text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.search} />
      </button>
      <ThemeToggle />
      {/* En móvil no cabe un quinto botón con texto grande: las opciones van en el menú. */}
      <AccessibilityPanel className="hidden sm:block" />
      <CartLink />
      <a
        href="/cv-pablo-garrido.pdf"
        download
        className="header-cv-download hidden min-h-11 items-center gap-1.5 rounded-sm border border-line px-3.5 text-xs font-semibold tracking-wider text-ink uppercase transition-colors hover:border-accent hover:text-accent lg:inline-flex"
      >
        CV <span aria-hidden="true">↓</span>
      </a>
      <Link
        href={contactHref}
        className="header-contact-cta hidden min-h-11 items-center gap-1 rounded-sm border border-accent bg-accent/5 px-4 text-xs font-semibold tracking-wider text-accent uppercase transition-colors hover:bg-accent hover:text-bg lg:inline-flex"
      >
        {dict.nav.contact}
      </Link>
    </div>
  );
}

function MobileNavPanel({
  open,
  links,
  downloadLabel,
  navRef,
  onClose,
}: {
  open: boolean;
  links: NavLinkItem[];
  downloadLabel: string;
  navRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  return (
    <nav
      ref={navRef}
      id="site-mobile-navigation"
      aria-label="Navegación principal móvil"
      className={open ? "mobile-nav-panel lg:hidden" : "hidden"}
    >
      <div className="mx-auto max-w-7xl px-5 py-3">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={onClose}
            aria-current={link.active ? "page" : undefined}
            className={link.active ? "mobile-nav-link mobile-nav-link-active" : "mobile-nav-link"}
          >
            {link.label} <span aria-hidden="true">↗</span>
          </Link>
        ))}
        <a className="mobile-nav-link" href="/cv-pablo-garrido.pdf" download onClick={onClose}>
          {downloadLabel} <span aria-hidden="true">↓</span>
        </a>
        <AccessibilityOptions className="mt-3 border-t border-line pt-4 sm:hidden" showLegend />
      </div>
    </nav>
  );
}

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
  const links = buildNavLinks(english, pathname);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-5 py-3 sm:flex-nowrap sm:py-0 md:px-12">
        <Link
          href={english ? "/en" : "/"}
          className="font-serif text-xl font-semibold tracking-tight transition-colors hover:text-accent"
        >
          {name}
          <span className="brand-dot">.</span>
        </Link>

        <div className="ml-auto flex items-center gap-3 sm:gap-6">
          <DesktopNav links={links} />
          <HeaderActions english={english} />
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

      <MobileNavPanel
        open={mobileMenuOpen}
        links={links}
        downloadLabel={dict.hero.downloadCta}
        navRef={mobileNavigation}
        onClose={() => setMobileMenuOpen(false)}
      />
    </header>
  );
}
