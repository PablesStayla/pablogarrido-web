"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  A11Y_CHANGE_EVENT,
  persistReduceMotion,
  persistTextSize,
  readStoredReduceMotion,
  readStoredTextSize,
  TEXT_SIZES,
  type TextSize,
} from "@/lib/accessibility";

const TEXT_SIZE_LABELS: Record<TextSize, string> = {
  normal: "Normal",
  large: "Grande",
  xlarge: "Muy grande",
};

/**
 * Lee las preferencias guardadas al montar y cada vez que cambian: hay dos
 * instancias (panel del encabezado y menú móvil) que deben mostrar lo mismo.
 */
function useStoredPreferences() {
  const [textSize, setTextSize] = useState<TextSize>("normal");
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const sync = () => {
      setTextSize(readStoredTextSize());
      setReduceMotion(readStoredReduceMotion());
    };
    sync();
    window.addEventListener(A11Y_CHANGE_EVENT, sync);
    return () => window.removeEventListener(A11Y_CHANGE_EVENT, sync);
  }, []);

  return { textSize, setTextSize, reduceMotion, setReduceMotion };
}

/** Opciones del visitante: tamaño de texto y reducción de movimiento. */
export function AccessibilityOptions({
  id,
  className,
  showLegend = false,
}: {
  id?: string;
  className: string;
  /** Título visible (menú móvil); en el panel flotante basta el del botón. */
  showLegend?: boolean;
}) {
  const { textSize, setTextSize, reduceMotion, setReduceMotion } = useStoredPreferences();

  return (
    <fieldset id={id} className={`min-w-0 ${className}`}>
      <legend className={showLegend ? "mb-3 text-sm font-semibold text-ink" : "sr-only"}>
        Opciones de accesibilidad
      </legend>
      <p className="mb-2 text-sm font-medium text-ink">Tamaño de texto</p>
      <div className="mb-4 flex gap-2">
        {TEXT_SIZES.map((size) => (
          <button
            key={size}
            type="button"
            aria-pressed={textSize === size}
            onClick={() => {
              persistTextSize(size);
              setTextSize(size);
            }}
            className={`flex-1 border px-2 py-2 text-sm ${
              textSize === size ? "border-accent text-accent" : "border-line text-muted"
            }`}
          >
            {TEXT_SIZE_LABELS[size]}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={reduceMotion}
          onChange={(event) => {
            persistReduceMotion(event.currentTarget.checked);
            setReduceMotion(event.currentTarget.checked);
          }}
        />
        Reducir movimiento
      </label>
    </fieldset>
  );
}

/** Botón «Aa» del encabezado que abre las opciones de accesibilidad. */
export function AccessibilityPanel({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className={`relative ${className}`.trim()}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Opciones de accesibilidad"
        className="flex size-11 items-center justify-center border border-line text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <span aria-hidden="true" className="text-sm font-medium">
          Aa
        </span>
      </button>
      {open ? (
        <AccessibilityOptions
          id={panelId}
          className="absolute right-0 top-full z-50 mt-2 w-64 border border-line bg-bg p-4 shadow-lg"
        />
      ) : null}
    </div>
  );
}
