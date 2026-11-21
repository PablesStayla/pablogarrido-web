"use client";

import { Icon, icons } from "@/components/icons";

/** Invoca `print()` de forma segura sobre el objeto ventana disponible. */
export function triggerBrowserPrint(
  target: { print?: () => void } | undefined = globalThis.window,
) {
  if (!target || typeof target.print !== "function") return false;
  target.print();
  return true;
}

/**
 * Botón con icono de impresora para lanzar `window.print()` aprovechando
 * los estilos `@media print` del sitio. Se oculta automáticamente al imprimir.
 */
export function PrintButton({
  label = "Imprimir",
  ariaLabel = "Imprimir página",
  className = "",
  disabled = false,
}: {
  label?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-print-hide
      disabled={disabled}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={() => triggerBrowserPrint()}
      className={className}
    >
      <Icon path={icons.printer} className="size-4 shrink-0" />
      {label ? <span>{label}</span> : null}
    </button>
  );
}
