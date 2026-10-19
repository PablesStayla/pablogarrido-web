"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon, icons } from "@/components/icons";
import { logout } from "@/lib/actions/auth";
import { searchAdmin } from "@/lib/actions/search";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: icons.dashboard, exact: true },
  { href: "/admin/analitica", label: "Analítica", icon: icons.activity },
  { href: "/admin/proyectos", label: "Proyectos", icon: icons.folder },
  { href: "/admin/experiencia", label: "Experiencia", icon: icons.briefcase },
  { href: "/admin/educacion", label: "Formación", icon: icons.graduation },
  { href: "/admin/habilidades", label: "Habilidades", icon: icons.tools },
  { href: "/admin/mensajes", label: "Mensajes", icon: icons.mail },
  { href: "/admin/auditoria", label: "Auditoría", icon: icons.history },
  { href: "/admin/ajustes", label: "Ajustes", icon: icons.settings },
  { href: "/admin/cursos", label: "Cursos", icon: icons.book },
  { href: "/admin/plantillas", label: "Plantillas", icon: icons.download },
];

const TYPE_LABEL: Record<string, string> = {
  proyecto: "Proyecto",
  mensaje: "Mensaje",
  curso: "Curso",
  experiencia: "Experiencia",
};

export function AdminShell({
  email,
  unread,
  children,
}: {
  email: string;
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    {
      type: string;
      id: number;
      title: string;
      subtitle: string;
      href: string;
    }[]
  >([]);
  const [isSearching, startSearch] = useTransition();
  const [searchOpen, setSearchOpen] = useState(false);

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      setSearchOpen(false);
      return;
    }
    startSearch(async () => {
      const results = await searchAdmin(query);
      setSearchResults(results);
      setSearchOpen(results.length > 0);
    });
  };

  return (
    <div className="min-h-dvh bg-surface">
      {open ? (
        <button
          type="button"
          aria-label="Cerrar menú"
          className="fixed inset-0 z-40 bg-ink/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#1c1815] text-[#ece7e0] transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <Link href="/admin" className="font-serif text-lg tracking-tight">
            Panel<span className="text-[#d08a55]">.</span>
          </Link>
          <button
            type="button"
            aria-label="Cerrar menú"
            className="p-1 text-white/60 hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
          >
            <Icon path={icons.x} />
          </button>
        </div>

        {/* Búsqueda global */}
        <div className="p-3">
          <label
            htmlFor="admin-global-search"
            className="block text-[10px] tracking-wider text-white/40 mb-1.5"
          >
            Buscar en el panel
          </label>
          <div className="relative">
            <input
              id="admin-global-search"
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.currentTarget.value)}
              onFocus={() => setSearchOpen(searchResults.length > 0)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
              placeholder="Proyectos, mensajes, cursos…"
              className="w-full bg-[#2a241f] border border-white/10 rounded px-3 py-2 text-sm text-white placeholder-white/30 focus:border-accent focus:outline-none transition-colors"
            />
            {isSearching && (
              <span className="absolute right-3 top-3 text-[10px] text-accent animate-pulse">
                ●
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSearchResults([]);
                setSearchOpen(false);
              }}
              className="absolute left-3 top-2.5 p-1 text-white/40 hover:text-white hidden md:block"
              aria-label="Limpiar búsqueda"
            >
              <Icon path={icons.x} className="size-4" />
            </button>
          </div>
          {searchOpen && searchResults.length > 0 && (
            <div className="mt-2 border border-white/10 bg-[#1c1815] rounded overflow-hidden max-h-64 overflow-y-auto">
              {searchResults.map((result) => (
                <Link
                  key={`${result.type}-${result.id}`}
                  href={result.href}
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    setSearchOpen(false);
                  }}
                  className="flex items-center gap-3 px-3 py-2.5 text-sm text-white/85 hover:bg-white/10 hover:text-white transition-colors border-b border-white/5 last:border-0"
                >
                  <Icon
                    path={
                      result.type === "proyecto"
                        ? icons.folder
                        : result.type === "mensaje"
                          ? icons.mail
                          : result.type === "curso"
                            ? icons.book
                            : icons.briefcase
                    }
                    className="size-3.5 shrink-0 text-accent"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{result.title}</div>
                    <div className="text-[10px] text-white/50 truncate">{result.subtitle}</div>
                  </div>
                  <span className="text-[10px] border border-accent/30 px-1.5 py-0.5 rounded text-accent">
                    {TYPE_LABEL[result.type]}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {NAV.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                      active
                        ? "bg-[#d08a55]/15 text-[#d08a55]"
                        : "text-white/65 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon path={item.icon} className="size-4 shrink-0" />
                    {item.label}
                    {item.href === "/admin/mensajes" && unread > 0 ? (
                      <span className="ml-auto rounded-full bg-[#d08a55] px-2 py-0.5 text-[10px] font-medium text-[#1c1815]">
                        {unread}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          <p className="truncate px-3 pb-2 text-xs text-white/40">{email}</p>
          <form action={logout}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-white/65 transition-colors hover:bg-white/5 hover:text-white"
            >
              <Icon path={icons.logout} className="size-4" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center border-b border-line bg-bg/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            aria-label="Abrir menú"
            onClick={() => setOpen(true)}
            className="flex size-9 items-center justify-center border border-line text-muted"
          >
            <Icon path={icons.menu} />
          </button>
          <span className="ml-3 font-serif text-lg">
            Panel<span className="text-accent">.</span>
          </span>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">{children}</main>
      </div>
    </div>
  );
}
