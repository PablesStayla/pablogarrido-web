export type PrintPreviewDocId =
  | "cv"
  | "analitica-industrial"
  | "indicadores-mineros"
  | "cartografia-minera";

export type PrintPreviewDocOption = {
  id: PrintPreviewDocId;
  label: string;
  shortLabel: string;
  sourcePath: string;
  kind: "cv" | "case-study";
};

export const PRINT_PREVIEW_DOCS: readonly PrintPreviewDocOption[] = [
  {
    id: "cv",
    label: "Currículum Vitae",
    shortLabel: "CV",
    sourcePath: "/cv",
    kind: "cv",
  },
  {
    id: "analitica-industrial",
    label: "Caso 01 · Analítica industrial",
    shortLabel: "Caso 01",
    sourcePath: "/casos/analitica-industrial",
    kind: "case-study",
  },
  {
    id: "indicadores-mineros",
    label: "Caso 02 · Datos mineros",
    shortLabel: "Caso 02",
    sourcePath: "/indicadores-mineros",
    kind: "case-study",
  },
  {
    id: "cartografia-minera",
    label: "Caso 03 · Cartografía minera",
    shortLabel: "Caso 03",
    sourcePath: "/casos/cartografia-minera",
    kind: "case-study",
  },
];

const VALID_DOC_IDS = new Set<string>(PRINT_PREVIEW_DOCS.map((doc) => doc.id));

function pickParam(raw: string | string[] | null | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (value ?? "").trim().toLowerCase();
}

/** Resuelve el identificador del documento a previsualizar, con respaldo seguro en `"cv"`. */
export function resolvePrintPreviewDoc(rawDoc?: string | string[] | null): PrintPreviewDocId {
  const candidate = pickParam(rawDoc);
  if (VALID_DOC_IDS.has(candidate)) {
    return candidate as PrintPreviewDocId;
  }
  return "cv";
}

/** Devuelve los metadatos descriptivos del documento seleccionado para la vista previa. */
export function getPrintPreviewDocOption(docId: PrintPreviewDocId): PrintPreviewDocOption {
  return PRINT_PREVIEW_DOCS.find((doc) => doc.id === docId) ?? PRINT_PREVIEW_DOCS[0];
}

export const A4_PAGE_HEIGHT_MM = 297;

/**
 * Determina si se aplica la simulación visual de `@media print` en pantalla.
 * Por defecto está activa (`true`); `?mode=raw` o `?simulate=0`/`false` muestran el CSS sin simular
 * para usar la emulación nativa de DevTools.
 */
export function resolvePrintPreviewSimulate(
  rawMode?: string | string[] | null,
  rawSimulate?: string | string[] | null,
): boolean {
  const mode = pickParam(rawMode);
  const simulate = pickParam(rawSimulate);
  if (mode === "raw" || simulate === "0" || simulate === "false") {
    return false;
  }
  return true;
}

/**
 * Determina si se muestran las guías visuales de salto de página A4 cada 297mm.
 * Activas por defecto (`true`); `?guides=0` o `?guides=false` las ocultan.
 */
export function resolvePrintPreviewGuides(rawGuides?: string | string[] | null): boolean {
  const value = pickParam(rawGuides);
  if (value === "0" || value === "false" || value === "off") {
    return false;
  }
  return true;
}

/** Construye la URL de navegación interna de `/print-preview`. */
export function buildPrintPreviewHref(
  docId: PrintPreviewDocId,
  simulate = true,
  guides = true,
): string {
  const params = new URLSearchParams({ doc: docId });
  if (!simulate) {
    params.set("mode", "raw");
  }
  if (!guides) {
    params.set("guides", "0");
  }
  return `/print-preview?${params.toString()}`;
}

export type A4PageBreakPlan = {
  /** Índices 1-based de marcas cada 297mm (`1` = 297mm, `2` = 594mm, etc.). */
  breaks: number[];
  /** Cantidad total estimada de hojas A4 según la altura medida. */
  totalPages: number;
};

/**
 * Calcula las marcas de salto de página cada 297mm para una altura dada en píxeles.
 * Mantiene la primera marca (`297mm`) incluso si el documento cabe en una sola hoja para
 * visualizar el límite inferior del primer folio A4.
 */
export function calculateA4PageBreaks(
  contentHeightPx: number,
  pageHeightPx: number,
): A4PageBreakPlan {
  if (
    !Number.isFinite(contentHeightPx) ||
    !Number.isFinite(pageHeightPx) ||
    contentHeightPx <= 0 ||
    pageHeightPx <= 0
  ) {
    return { breaks: [], totalPages: 0 };
  }

  const tolerancePx = 8;
  const effectiveHeight = Math.max(0, contentHeightPx - tolerancePx);
  const totalPages = Math.max(1, Math.ceil(effectiveHeight / pageHeightPx));
  const breakCount = Math.max(1, Math.floor(effectiveHeight / pageHeightPx));

  const breaks: number[] = [];
  for (let index = 1; index <= breakCount; index += 1) {
    breaks.push(index);
  }

  return { breaks, totalPages };
}

/** Habilita la ruta de vista previa únicamente en entorno de desarrollo. */
export function isPrintPreviewEnabled(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv === "development";
}
