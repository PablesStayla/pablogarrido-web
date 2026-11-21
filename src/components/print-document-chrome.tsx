"use client";

import { type ReactNode, useEffect, useState } from "react";
import { formatPrintDate, formatPrintIsoDate, type PrintDocumentMeta } from "@/lib/print-meta";

type FormattedPrintDate = {
  iso: string;
  label: string;
};

function resolvePrintDate(value: Date | number): FormattedPrintDate {
  return {
    iso: formatPrintIsoDate(value),
    label: formatPrintDate(value),
  };
}

/**
 * Muestra la fecha actual calculada en el cliente (y actualizada en `beforeprint`)
 * sin provocar discrepancias de hidratación en páginas estáticas.
 */
function PrintCurrentDate({
  prefix,
  dateOverride,
}: {
  prefix: string;
  dateOverride?: Date | number;
}) {
  const [dateState, setDateState] = useState<FormattedPrintDate | null>(() =>
    dateOverride !== undefined ? resolvePrintDate(dateOverride) : null,
  );

  useEffect(() => {
    if (dateOverride !== undefined) {
      setDateState(resolvePrintDate(dateOverride));
      return;
    }

    const refresh = () => {
      setDateState(resolvePrintDate(new Date()));
    };

    refresh();
    window.addEventListener("beforeprint", refresh);
    return () => window.removeEventListener("beforeprint", refresh);
  }, [dateOverride]);

  if (!dateState) {
    return <span className="print-sheet-date" />;
  }

  return (
    <span className="print-sheet-date">
      {prefix}{" "}
      <time dateTime={dateState.iso} data-print-date>
        {dateState.label}
      </time>
    </span>
  );
}

/**
 * Envuelve el contenido de CV y casos de estudio con cabecera y pie exclusivos de `@media print`.
 * En pantalla permanecen ocultos (`display: none`); en papel se repiten por hoja mediante grupos
 * de tabla CSS sin alterar el flujo de pantalla.
 */
export function PrintDocumentShell({
  meta,
  className = "",
  dateOverride,
  children,
}: {
  meta: PrintDocumentMeta;
  className?: string;
  dateOverride?: Date | number;
  children: ReactNode;
}) {
  const sheetClassName = className ? `print-sheet ${className}` : "print-sheet";

  return (
    <div className={sheetClassName}>
      <div className="print-sheet-head" data-print-chrome="header">
        <div className="print-sheet-head-row">
          <div className="print-sheet-head-cell">
            <header className="print-sheet-header">
              <div className="print-sheet-header-main">
                <span className="print-sheet-eyebrow">{meta.eyebrow}</span>
                <p className="print-sheet-title">{meta.title}</p>
              </div>
              <PrintCurrentDate prefix="Impreso el" dateOverride={dateOverride} />
            </header>
          </div>
        </div>
      </div>

      <div className="print-sheet-body">
        <div className="print-sheet-body-row">
          <div className="print-sheet-body-cell">{children}</div>
        </div>
      </div>

      <div className="print-sheet-foot" data-print-chrome="footer">
        <div className="print-sheet-foot-row">
          <div className="print-sheet-foot-cell">
            <footer className="print-sheet-footer">
              <div className="print-sheet-footer-main">
                <span className="print-sheet-footer-title">{meta.title}</span>
                <span className="print-sheet-footer-sub">{meta.subtitle}</span>
              </div>
              <div className="print-sheet-footer-meta">
                <PrintCurrentDate prefix="Fecha:" dateOverride={dateOverride} />
                <span className="print-sheet-page-preview" aria-hidden="true" />
              </div>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
