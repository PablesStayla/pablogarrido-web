"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AdminBreadcrumbs } from "@/components/admin/breadcrumbs";
import { DensityToggle } from "@/components/admin/density-toggle";
import { ADMIN_NAV, isAdminNavActive } from "@/components/admin/nav";
import { Icon, icons } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { logout } from "@/lib/actions/auth";

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function nextFocusEdge(
  shiftKey: boolean,
  first: HTMLElement,
  last: HTMLElement,
): HTMLElement | null {
  const active = document.activeElement;
  if (shiftKey) return active === first ? last : null;
  return active === last ? first : null;
}

function wrapFocusEdge(event: KeyboardEvent, first: HTMLElement, last: HTMLElement): void {
  const target = nextFocusEdge(event.shiftKey, first, last);
  if (!target) return;
  event.preventDefault();
  target.focus();
}

/** Encierra el tabulador dentro del panel móvil. */
function trapTab(event: KeyboardEvent, container: HTMLElement) {
  const focusables = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.offsetParent !== null,
  );
  if (focusables.length === 0) return;
  wrapFocusEdge(event, focusables[0], focusables[focusables.length - 1]);
}

export type AdminWorkspaceContextValue = {
  state: {
    email: string;
    unread: number;
    pendingSuggestions: number;
    drawerOpen: boolean;
    paletteOpen: boolean;
    shortcutsOpen: boolean;
  };
  actions: {
    setDrawerOpen: (open: boolean) => void;
    closeDrawerWithFocus: () => void;
    setPaletteOpen: (open: boolean) => void;
    togglePalette: () => void;
    setShortcutsOpen: (open: boolean) => void;
  };
  meta: {
    asideRef: RefObject<HTMLElement | null>;
    closeRef: RefObject<HTMLButtonElement | null>;
    openerRef: RefObject<HTMLButtonElement | null>;
  };
};

const AdminWorkspaceContext = createContext<AdminWorkspaceContextValue | null>(null);

/** Consume el estado compartido del panel administrativo (React 19 `use()`). */
export function useAdminWorkspace(): AdminWorkspaceContextValue {
  const ctx = use(AdminWorkspaceContext);
  if (!ctx) throw new Error("useAdminWorkspace debe usarse dentro de AdminWorkspace.Provider");
  return ctx;
}

function useDrawerEffects(
  drawerOpen: boolean,
  asideRef: RefObject<HTMLElement | null>,
  closeRef: RefObject<HTMLButtonElement | null>,
  closeDrawerWithFocus: () => void,
) {
  useEffect(() => {
    if (!drawerOpen) return;
    const aside = asideRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawerWithFocus();
        return;
      }
      if (event.key === "Tab" && aside) trapTab(event, aside);
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen, asideRef, closeRef, closeDrawerWithFocus]);
}

function AdminWorkspaceProvider({
  email,
  unread,
  pendingSuggestions,
  children,
}: {
  email: string;
  unread: number;
  pendingSuggestions: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: cierra el drawer móvil al navegar
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const closeDrawerWithFocus = useCallback(() => {
    setDrawerOpen(false);
    openerRef.current?.focus();
  }, []);

  const togglePalette = useCallback(() => {
    setPaletteOpen((current) => !current);
  }, []);

  useDrawerEffects(drawerOpen, asideRef, closeRef, closeDrawerWithFocus);

  const value = useMemo<AdminWorkspaceContextValue>(
    () => ({
      state: { email, unread, pendingSuggestions, drawerOpen, paletteOpen, shortcutsOpen },
      actions: {
        setDrawerOpen,
        closeDrawerWithFocus,
        setPaletteOpen,
        togglePalette,
        setShortcutsOpen,
      },
      meta: { asideRef, closeRef, openerRef },
    }),
    [
      email,
      unread,
      pendingSuggestions,
      drawerOpen,
      paletteOpen,
      shortcutsOpen,
      closeDrawerWithFocus,
      togglePalette,
    ],
  );

  return (
    <AdminWorkspaceContext value={value}>
      <div className="min-h-dvh bg-surface">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:border focus:border-accent focus:bg-bg focus:px-4 focus:py-2 focus:text-sm"
        >
          Saltar al contenido
        </a>
        {children}
      </div>
    </AdminWorkspaceContext>
  );
}

function badgeCountFor(
  badge: (typeof ADMIN_NAV)[number]["items"][number]["badge"],
  unread: number,
  pendingSuggestions: number,
): number {
  if (badge === "messages") return unread;
  if (badge === "suggestions") return pendingSuggestions;
  return 0;
}

function AdminRailNav() {
  const pathname = usePathname();
  const { state, actions } = useAdminWorkspace();

  return (
    <nav className="flex-1 overflow-y-auto pb-4">
      {ADMIN_NAV.map((group) => (
        <div key={group.label}>
          <p className="admin-rail-group">{group.label}</p>
          <ul className="space-y-0.5 px-2">
            {group.items.map((item) => {
              const active = isAdminNavActive(item, pathname);
              const count = badgeCountFor(item.badge, state.unread, state.pendingSuggestions);
              const badgeUnit = item.badge === "messages" ? "sin leer" : "pendientes";
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={count > 0 ? `${item.label}, ${count} ${badgeUnit}` : undefined}
                    onClick={() => actions.setDrawerOpen(false)}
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
  );
}

function AdminWorkspaceRail() {
  const { state, actions, meta } = useAdminWorkspace();
  return (
    <>
      {state.drawerOpen ? (
        <button
          type="button"
          aria-label="Cerrar menú"
          className="fixed inset-0 z-40 bg-ink/50 lg:hidden"
          onClick={() => actions.setDrawerOpen(false)}
        />
      ) : null}

      <aside
        ref={meta.asideRef}
        id="admin-navigation"
        aria-label="Navegación del panel"
        className={`admin-rail fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col transition-transform duration-200 lg:translate-x-0 ${
          state.drawerOpen ? "visible translate-x-0" : "invisible -translate-x-full lg:visible"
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
            ref={meta.closeRef}
            type="button"
            aria-label="Cerrar menú"
            className="flex size-11 items-center justify-center text-[var(--admin-rail-muted)] transition-colors hover:text-white lg:hidden"
            onClick={actions.closeDrawerWithFocus}
          >
            <Icon path={icons.x} />
          </button>
        </div>

        <AdminRailNav />

        <div className="admin-rail-sep shrink-0 border-t p-3">
          <div className="px-2">
            <p className="truncate text-xs text-[var(--admin-rail-muted)]">{state.email}</p>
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
    </>
  );
}

function AdminWorkspaceSearchTrigger() {
  const { actions } = useAdminWorkspace();
  return (
    <>
      <button
        type="button"
        onClick={() => actions.setPaletteOpen(true)}
        className="hidden min-h-11 items-center gap-2 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent sm:inline-flex"
      >
        <Icon path={icons.search} className="size-3.5" />
        Buscar
        <kbd className="border border-line px-1.5 py-0.5 text-[10px]">⌘K</kbd>
      </button>
      <button
        type="button"
        aria-label="Buscar en el panel"
        onClick={() => actions.setPaletteOpen(true)}
        className="flex size-11 items-center justify-center border border-line text-muted transition-colors hover:border-accent hover:text-accent sm:hidden"
      >
        <Icon path={icons.search} />
      </button>
    </>
  );
}

function AdminWorkspaceAccountMenu() {
  const { state } = useAdminWorkspace();
  const initial = state.email.slice(0, 1).toUpperCase();
  return (
    <details className="relative hidden lg:block">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 border border-line px-2.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent [&::-webkit-details-marker]:hidden">
        <span className="flex size-7 items-center justify-center rounded-full bg-accent/10 text-[10px] font-semibold text-accent">
          {initial}
        </span>
        <span className="max-w-[11rem] truncate">{state.email}</span>
        <Icon path={icons.arrowRight} className="size-3 rotate-90" />
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-72 border border-line bg-bg p-2 shadow-xl">
        <p className="px-2 py-1 text-[10px] font-medium tracking-[0.18em] text-muted uppercase">
          Sesión
        </p>
        <p className="truncate px-2 pb-2 text-xs text-muted">{state.email}</p>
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
  );
}

function AdminWorkspaceTopbar({ children }: { children?: ReactNode }) {
  const { state, actions, meta } = useAdminWorkspace();
  return (
    <header className="admin-topbar sticky top-0 z-30 border-b border-line">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
        <button
          ref={meta.openerRef}
          type="button"
          aria-label="Abrir menú"
          aria-expanded={state.drawerOpen}
          aria-controls="admin-navigation"
          onClick={() => actions.setDrawerOpen(true)}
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
        <div className="ml-auto flex items-center gap-2">{children}</div>
      </div>
    </header>
  );
}

function AdminWorkspaceFrame({ children }: { children: ReactNode }) {
  return <div className="lg:pl-[17rem]">{children}</div>;
}

function AdminWorkspaceMain({ children }: { children: ReactNode }) {
  return (
    <main
      id="contenido"
      className="admin-main mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10"
    >
      <AdminBreadcrumbs className="mb-5 lg:hidden" />
      {children}
    </main>
  );
}

/** Compound components del espacio de trabajo administrativo. */
export const AdminWorkspace = {
  Provider: AdminWorkspaceProvider,
  Rail: AdminWorkspaceRail,
  Frame: AdminWorkspaceFrame,
  Topbar: AdminWorkspaceTopbar,
  SearchTrigger: AdminWorkspaceSearchTrigger,
  AccountMenu: AdminWorkspaceAccountMenu,
  Main: AdminWorkspaceMain,
};
