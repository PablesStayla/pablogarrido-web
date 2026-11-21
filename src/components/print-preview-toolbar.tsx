import Link from "next/link";
import { Icon, icons } from "@/components/icons";
import {
  buildPrintPreviewHref,
  getPrintPreviewDocOption,
  PRINT_PREVIEW_DOCS,
  type PrintPreviewDocId,
} from "@/lib/print-preview";

/**
 * Barra superior exclusiva del entorno de desarrollo para cambiar entre CV y casos de estudio
 * y alternar entre simulación visual en pantalla y CSS nativo de `@media print`.
 * Se oculta automáticamente en `@media print` mediante `data-print-hide`.
 */
export function PrintPreviewToolbar({
  docId,
  simulatePrint,
  showGuides = true,
}: {
  docId: PrintPreviewDocId;
  simulatePrint: boolean;
  showGuides?: boolean;
}) {
  const currentDoc = getPrintPreviewDocOption(docId);

  return (
    <header
      data-print-hide
      className="print-preview-toolbar sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-sm"
    >
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 border border-accent/40 bg-bg px-2.5 py-1 text-[11px] font-semibold tracking-wider text-accent uppercase">
            <Icon path={icons.printer} className="size-3.5 shrink-0" />
            Print Preview · DEV
          </span>
          <p className="text-xs text-muted">
            Documento: <strong className="font-semibold text-ink">{currentDoc.label}</strong>
          </p>
        </div>

        <nav
          aria-label="Seleccionar documento para vista previa"
          className="flex flex-wrap gap-1.5"
        >
          {PRINT_PREVIEW_DOCS.map((option) => {
            const active = option.id === docId;
            return (
              <Link
                key={option.id}
                href={buildPrintPreviewHref(option.id, simulatePrint, showGuides)}
                aria-current={active ? "page" : undefined}
                className={`border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-line bg-bg text-muted hover:border-accent/60 hover:text-ink"
                }`}
              >
                {option.shortLabel}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <nav
            aria-label="Modo de visualización CSS"
            className="inline-flex border border-line bg-bg p-0.5 text-xs"
          >
            <Link
              href={buildPrintPreviewHref(docId, true, showGuides)}
              aria-current={simulatePrint ? "true" : undefined}
              className={`px-2.5 py-1 font-medium transition-colors ${
                simulatePrint ? "bg-ink text-bg" : "text-muted hover:text-ink"
              }`}
            >
              Simular @media print
            </Link>
            <Link
              href={buildPrintPreviewHref(docId, false, showGuides)}
              aria-current={!simulatePrint ? "true" : undefined}
              className={`px-2.5 py-1 font-medium transition-colors ${
                !simulatePrint ? "bg-ink text-bg" : "text-muted hover:text-ink"
              }`}
            >
              CSS nativo (DevTools)
            </Link>
          </nav>

          <Link
            href={buildPrintPreviewHref(docId, simulatePrint, !showGuides)}
            aria-pressed={showGuides}
            className={`border px-3 py-1.5 text-xs font-medium transition-colors ${
              showGuides
                ? "border-accent bg-accent/10 text-accent"
                : "border-line bg-bg text-muted hover:border-accent/60 hover:text-ink"
            }`}
          >
            Guías A4 · 297mm
          </Link>

          <Link
            href={currentDoc.sourcePath}
            className="border border-line bg-bg px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            Ruta original ↗
          </Link>
          <Link
            href="/"
            className="border border-line bg-bg px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            ← Inicio
          </Link>
        </div>
      </div>
    </header>
  );
}
