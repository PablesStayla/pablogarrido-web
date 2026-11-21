"use client";

import { useEffect, useState } from "react";

type Density = "comfortable" | "compact";
const STORAGE_KEY = "admin-density";

export function DensityToggle({ className = "" }: { className?: string }) {
  const [density, setDensity] = useState<Density>("comfortable");

  useEffect(() => {
    setDensity(document.documentElement.dataset.density === "compact" ? "compact" : "comfortable");
  }, []);

  function toggle() {
    const next: Density = density === "compact" ? "comfortable" : "compact";
    document.documentElement.dataset.density = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // localStorage no disponible
    }
    setDensity(next);
  }

  const compact = density === "compact";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={compact}
      onClick={toggle}
      className={`flex min-h-11 w-full items-center justify-between gap-3 px-2 text-left text-xs transition-colors ${className}`}
    >
      <span>Vista compacta</span>
      <span
        aria-hidden="true"
        className={`flex h-5 w-9 items-center border px-0.5 transition-colors ${
          compact ? "border-accent bg-accent/15" : "border-line bg-surface"
        }`}
      >
        <span
          className={`size-3.5 bg-current transition-transform ${
            compact ? "translate-x-4 bg-accent" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}
