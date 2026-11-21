"use client";

import { useEffect, useRef, useState } from "react";
import {
  A4_PAGE_HEIGHT_MM,
  type A4PageBreakPlan,
  calculateA4PageBreaks,
} from "@/lib/print-preview";

const EMPTY_PLAN: A4PageBreakPlan = { breaks: [], totalPages: 0 };

/**
 * Superposición visual no interactiva que marca los saltos de página A4 cada 297mm
 * dentro de `/print-preview`. Se oculta automáticamente en `@media print`.
 */
export function PrintPreviewPageGuides({ enabled = true }: { enabled?: boolean }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const [plan, setPlan] = useState<A4PageBreakPlan>(EMPTY_PLAN);

  useEffect(() => {
    if (!enabled) {
      setPlan(EMPTY_PLAN);
      return;
    }

    const rootEl = rootRef.current;
    const probeEl = probeRef.current;
    const containerEl = rootEl?.closest("[data-print-preview-container]") as HTMLElement | null;
    if (!rootEl || !probeEl || !containerEl) {
      return;
    }

    const updatePlan = () => {
      const pageHeightPx = probeEl.getBoundingClientRect().height;
      const docEl = containerEl.firstElementChild as HTMLElement | null;
      const contentHeightPx =
        docEl && docEl !== rootEl
          ? docEl.getBoundingClientRect().bottom - containerEl.getBoundingClientRect().top
          : containerEl.scrollHeight;
      setPlan(calculateA4PageBreaks(contentHeightPx, pageHeightPx));
    };

    updatePlan();

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updatePlan) : null;
    observer?.observe(containerEl);
    window.addEventListener("resize", updatePlan);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updatePlan);
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <div
      ref={rootRef}
      data-print-hide="true"
      data-print-preview-page-guides="true"
      aria-hidden="true"
      className="print-preview-page-guides"
    >
      <div ref={probeRef} className="print-preview-a4-probe" />
      {plan.breaks.map((pageIndex) => {
        const positionMm = pageIndex * A4_PAGE_HEIGHT_MM;
        const isLastSheetBoundary = pageIndex >= plan.totalPages;
        const label = isLastSheetBoundary
          ? `Límite A4 · Pág. ${pageIndex} · ${positionMm} mm`
          : `Salto A4 · Pág. ${pageIndex} → ${pageIndex + 1} · ${positionMm} mm`;

        return (
          <div
            key={pageIndex}
            data-page-break-marker={pageIndex}
            className="print-preview-page-break"
            style={{ top: `calc(${pageIndex} * ${A4_PAGE_HEIGHT_MM}mm)` }}
          >
            <span className="print-preview-page-break-label">{label}</span>
          </div>
        );
      })}
    </div>
  );
}
