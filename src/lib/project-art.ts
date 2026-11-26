/**
 * Ilustración de cada proyecto destacado en la portada. La variante se elige
 * por el slug (así cada proyecto conserva su dibujo aunque cambie el orden);
 * si ningún patrón coincide, se rota por posición.
 */

export const PROJECT_ART_VARIANTS = [
  "grains",
  "cyclone",
  "control",
  "bars",
  "nodes",
  "map",
  "kinetics",
] as const;

export type ProjectArtVariant = (typeof PROJECT_ART_VARIANTS)[number];

const SLUG_PATTERNS: ReadonlyArray<[RegExp, ProjectArtVariant]> = [
  [/mojabilidad|mineral|lixivia|aglomera/, "grains"],
  [/hidrocicl|cicl[oó]n|cfd/, "cyclone"],
  [/anal[ií]tica|procesos-industriales|turno/, "control"],
  [/datos-abiertos|series|wdi|banco-mundial/, "bars"],
  [/software|herramientas-ia|mcp|\bia\b/, "nodes"],
  [/cartograf|sig\b|geo/, "map"],
  [/simulaci[oó]n|flotaci[oó]n|pourbaix|cin[eé]tica/, "kinetics"],
];

function slugOf(href: string): string {
  return href.split("/").filter(Boolean).pop()?.toLowerCase() ?? "";
}

function variantByIndex(index: number): ProjectArtVariant {
  const size = PROJECT_ART_VARIANTS.length;
  return PROJECT_ART_VARIANTS[((index % size) + size) % size] ?? "grains";
}

export function projectArtVariant(href: string, index: number): ProjectArtVariant {
  const slug = slugOf(href);
  return SLUG_PATTERNS.find(([pattern]) => pattern.test(slug))?.[1] ?? variantByIndex(index);
}
