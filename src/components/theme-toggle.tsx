"use client";

import { useEffect, useState } from "react";
import { Icon, icons } from "@/components/icons";

export function ThemeToggle({ english = false }: { english?: boolean }) {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {
      // localStorage no disponible
    }
    setTheme(next);
  }

  const isDark = theme === "dark";
  const nextModeTitle = english
    ? isDark
      ? "Switch to light mode"
      : "Switch to dark mode"
    : isDark
      ? "Cambiar a modo claro"
      : "Cambiar a modo oscuro";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Cambiar entre tema claro y oscuro"
      aria-pressed={theme === null ? undefined : isDark}
      title={nextModeTitle}
      className="group inline-flex h-9 shrink-0 items-center gap-0.5 rounded-md border border-line bg-surface p-0.5 transition-colors duration-200 hover:border-accent active:scale-[0.98]"
    >
      <span
        aria-hidden="true"
        className="flex size-7 items-center justify-center rounded-[4px] bg-ink text-bg shadow-xs transition-all duration-200 dark:bg-transparent dark:text-muted dark:shadow-none dark:group-hover:text-ink"
      >
        <Icon path={icons.sun} className="size-3.5" />
      </span>
      <span
        aria-hidden="true"
        className="flex size-7 items-center justify-center rounded-[4px] text-muted transition-all duration-200 group-hover:text-ink dark:bg-ink dark:text-bg dark:shadow-xs dark:group-hover:text-bg"
      >
        <Icon path={icons.moon} className="size-3.5" />
      </span>
    </button>
  );
}
