"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { AdminBreadcrumbs } from "@/components/admin/breadcrumbs";
import { AdminCommandPalette } from "@/components/admin/command-palette";
import { DensityToggle } from "@/components/admin/density-toggle";
import { AdminFormGuard } from "@/components/admin/form-guard";
import { ADMIN_NAV, isAdminNavActive } from "@/components/admin/nav";
import { AdminShortcuts } from "@/components/admin/shortcuts";
import { Icon, icons } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { logout } from "@/lib/actions/auth";

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Encierra el tabulador dentro del panel móvil. */
function trapTab(event: KeyboardEvent, container: HTMLElement) {
  const focusables = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.offsetParent !== null,
  );
  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function AdminShell({
  email,
  unread,
  pendingSuggestions,
  children,
}: {
  email: string;
  unread: number;
  pendingSuggestions: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const initial = email.slice(0, 1).toUpperCase();

  // La navegación cierra el drawer móvil.
  // biome-ignore lint/correctness/useExhaustiveDependencies: se reinicia al cambiar de ruta
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const aside = asideRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function closeDrawer() {
      setOpen(false);
      openerRef.current?.focus();
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (event.key === "Tab" && aside) trapTab(event, aside);
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function badgeCount(item: (typeof ADMIN_NAV)[number]["items"][number]) {
    if (item.badge === "messages") return unread;
    if (item.badge === "suggestions") return pendingSuggestions;
    return 0;
  }

  return (
    <div className="min-h-dvh bg-surface">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:border focus:border-accent focus:bg-bg focus:px-4 focus:py-2 focus:text-sm"
      >
        Saltar al contenido
      </a>

      {open ? (
        <button
          type="button"
          aria-label="Cerrar menú"
          className="fixed inset-0 z-40 bg-ink/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside
        ref={asideRef}
        id="admin-navigation"
        aria-label="Navegación del panel"
        className={`admin-rail fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col transition-transform duration-200 lg:translate-x-0 ${
          open ? "visible translate-x-0" : "invisible -translate-x-full lg:visible"
        }`}
      >
        <div className="admin-rail-sep flex h-16 shrink-0 items-center justify-between border-b px-5">
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center font-serif text-lg tracking-tight"
          >
            Panel<span className="text-[var(--admin-rail-active)]">.</span>
          </Link>
          <button
            ref={closeRef}
            type="button"
            aria-label="Cerrar menú"
            className="flex size-11 items-center justify-center text-[var(--admin-rail-muted)] transition-colors hover:text-white lg:hidden"
            onClick={() => {
              setOpen(false);
              openerRef.current?.focus();
            }}
          >
            <Icon path={icons.x} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto pb-4">
          {ADMIN_NAV.map((group) => (
            <div key={group.label}>
              <p className="admin-rail-group">{group.label}</p>
              <ul className="space-y-0.5 px-2">
                {group.items.map((item) => {
                  const active = isAdminNavActive(item, pathname);
                  const count = badgeCount(item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        aria-label={
                          count > 0
                            ? `${item.label}, ${count} ${
                                item.badge === "messages" ? "sin leer" : "pendientes"
                              }`
                            : undefined
                        }
                        onClick={() => setOpen(false)}
                        className="admin-rail-link"
                      >
                        <Icon path={item.icon} className="size-4 shrink-0" />
                        <span>{item.label}</span>
                        {count > 0 ? (
                          <span className="admin-rail-count" aria-hidden="true">
                            {count}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="admin-rail-sep shrink-0 border-t p-3">
          <div className="px-2">
            <p className="truncate text-xs text-[var(--admin-rail-muted)]">{email}</p>
            <div className="mt-2 space-y-1 lg:hidden">
              <DensityToggle className="text-[var(--admin-rail-muted)] hover:text-white" />
              <div className="flex items-center justify-between px-2">
                <span className="text-xs text-[var(--admin-rail-muted)]">Tema</span>
                <ThemeToggle className="border-[var(--admin-rail-line)] text-[var(--admin-rail-muted)] hover:border-[var(--admin-rail-active)] hover:text-white" />
              </div>
            </div>
            <form action={logout}>
              <button type="submit" className="admin-rail-link mt-2 w-full text-xs">
                <Icon path={icons.logout} className="size-4" />
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[17rem]">
        <header className="admin-topbar sticky top-0 z-30 border-b border-line">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
            <button
              ref={openerRef}
              type="button"
              aria-label="Abrir menú"
              aria-expanded={open}
              aria-controls="admin-navigation"
              onClick={() => setOpen(true)}
              className="flex size-11 items-center justify-center border border-line text-muted transition-colors hover:border-accent hover:text-accent lg:hidden"
            >
              <Icon path={icons.menu} />
            </button>
            <Link
              href="/admin"
              className="inline-flex min-h-11 items-center font-serif text-lg lg:hidden"
            >
              Panel<span className="text-accent">.</span>
            </Link>
            <AdminBreadcrumbs className="hidden lg:block" />

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden min-h-11 items-center gap-2 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent sm:inline-flex"
              >
                <Icon path={icons.search} className="size-3.5" />
                Buscar
                <kbd className="border border-line px-1.5 py-0.5 text-[10px]">⌘K</kbd>
              </button>
              <button
                type="button"
                aria-label="Buscar en el panel"
                onClick={() => setPaletteOpen(true)}
                className="flex size-11 items-center justify-center border border-line text-muted transition-colors hover:border-accent hover:text-accent sm:hidden"
              >
                <Icon path={icons.search} />
              </button>
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>

              <details className="relative hidden lg:block">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 border border-line px-2.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent [&::-webkit-details-marker]:hidden">
                  <span className="flex size-7 items-center justify-center rounded-full bg-accent/10 text-[10px] font-semibold text-accent">
                    {initial}
                  </span>
                  <span className="max-w-[11rem] truncate">{email}</span>
                  <Icon path={icons.arrowRight} className="size-3 rotate-90" />
                </summary>
                <div className="absolute right-0 z-50 mt-2 w-72 border border-line bg-bg p-2 shadow-xl">
                  <p className="px-2 py-1 text-[10px] font-medium tracking-[0.18em] text-muted uppercase">
                    Sesión
                  </p>
                  <p className="truncate px-2 pb-2 text-xs text-muted">{email}</p>
                  <a
                    href={PUBLIC_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-11 items-center gap-2 px-2 text-xs text-muted transition-colors hover:text-accent"
                  >
                    <Icon path={icons.eye} className="size-3.5" />
                    Ver sitio público ↗
                  </a>
                  <div className="my-1 border-t border-line" />
                  <DensityToggle className="text-muted hover:text-ink" />
                  <div className="my-1 border-t border-line" />
                  <form action={logout}>
                    <button
                      type="submit"
                      className="flex min-h-11 w-full items-center gap-2 px-2 text-xs text-muted transition-colors hover:text-signal"
                    >
                      <Icon path={icons.logout} className="size-3.5" />
                      Cerrar sesión
                    </button>
                  </form>
                </div>
              </details>
            </div>
          </div>
        </header>

        <main
          id="contenido"
          className="admin-main mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10"
        >
          <AdminBreadcrumbs className="mb-5 lg:hidden" />
          {children}
        </main>
      </div>

      <AdminCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onShowShortcuts={() => setShortcutsOpen(true)}
        unread={unread}
        pendingSuggestions={pendingSuggestions}
      />
      <AdminShortcuts helpOpen={shortcutsOpen} onHelpOpenChange={setShortcutsOpen} />
      <AdminToast />
      <AdminFormGuard />
    </div>
  );
}
