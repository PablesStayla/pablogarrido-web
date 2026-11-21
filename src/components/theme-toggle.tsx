"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, icons } from "@/components/icons";
import {
  applyThemeToDocument,
  parseStoredTheme,
  persistTheme,
  readDocumentTheme,
  readStoredTheme,
  readSystemPrefersDark,
  resolveActiveTheme,
  resolveTheme,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  type Theme,
} from "@/lib/theme";

function subscribeThemeSync(onTheme: (next: Theme) => void): () => void {
  const onCustomChange = (event: Event) => {
    const next = parseStoredTheme((event as CustomEvent<Theme>).detail);
    if (!next) return;
    applyThemeToDocument(next);
    onTheme(next);
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    const next = resolveTheme(event.newValue, readSystemPrefersDark());
    applyThemeToDocument(next);
    onTheme(next);
  };

  const media =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

  const onSystemChange = (event: MediaQueryListEvent) => {
    if (readStoredTheme()) return;
    const next: Theme = event.matches ? "dark" : "light";
    applyThemeToDocument(next);
    onTheme(next);
  };

  const onPageShow = () => {
    const current = resolveActiveTheme();
    applyThemeToDocument(current);
    onTheme(current);
  };

  window.addEventListener(THEME_CHANGE_EVENT, onCustomChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onPageShow);
  media?.addEventListener("change", onSystemChange);

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onCustomChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onPageShow);
    media?.removeEventListener("change", onSystemChange);
  };
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    if (!pathname) return;
    const current = resolveActiveTheme();
    applyThemeToDocument(current);
    setTheme(current);
  }, [pathname]);

  useEffect(() => subscribeThemeSync(setTheme), []);

  function toggle() {
    const current = readDocumentTheme() ?? resolveActiveTheme();
    const next: Theme = current === "dark" ? "light" : "dark";
    persistTheme(next);
    setTheme(next);
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Cambiar entre tema claro y oscuro"
      aria-pressed={isDark}
      title={isDark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
      className={`flex size-11 items-center justify-center border border-line text-muted transition-colors hover:border-accent hover:text-accent ${className}`.trim()}
    >
      <Icon path={icons.sun} className="size-4 theme-icon-sun" />
      <Icon path={icons.moon} className="size-4 theme-icon-moon" />
    </button>
  );
}
