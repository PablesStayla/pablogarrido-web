import { chileDay, formatChileDate } from "@/lib/chile-time";

export type PrintDocumentMeta = {
  eyebrow: string;
  title: string;
  subtitle: string;
};

/** Formatea una fecha en español de Chile para cabecera y pie de página impresos. */
export function formatPrintDate(value: Date | number = new Date()): string {
  return formatChileDate(value);
}

/** Devuelve la fecha ISO (YYYY-MM-DD) en zona horaria de Chile para atributos `<time>`. */
export function formatPrintIsoDate(value: Date | number = new Date()): string {
  return chileDay(value);
}

/** Construye los metadatos impresos del currículum con el nombre y título profesional. */
export function buildCvPrintMeta(name: string, professionalTitle?: string): PrintDocumentMeta {
  const cleanName = name.trim() || "Pablo Garrido";
  const cleanRole = professionalTitle?.trim();
  return {
    eyebrow: "Currículum Vitae",
    title: `Currículum Vitae — ${cleanName}`,
    subtitle: cleanRole ? `${cleanName} · ${cleanRole}` : cleanName,
  };
}

/** Construye los metadatos impresos estandarizados de un caso de estudio. */
export function buildCasePrintMeta({
  number,
  category,
  title,
  authorName = "Pablo Garrido",
}: {
  number: string;
  category: string;
  title: string;
  authorName?: string;
}): PrintDocumentMeta {
  const cleanNumber = number.trim();
  const cleanCategory = category.trim();
  const cleanTitle = title.trim();
  return {
    eyebrow: cleanCategory ? `Caso ${cleanNumber} / ${cleanCategory}` : `Caso ${cleanNumber}`,
    title: `Caso ${cleanNumber} — ${cleanTitle}`,
    subtitle: cleanCategory ? `${authorName} · ${cleanCategory}` : authorName,
  };
}

/** Resume en texto legible los filtros activos del registro de auditoría para encabezado/pie PDF. */
export function formatAuditFilterSummary({
  action,
  q,
  from,
  to,
  total,
  shown,
}: {
  action?: string;
  q?: string;
  from?: string;
  to?: string;
  total: number;
  shown?: number;
}): string {
  const parts: string[] = [];
  const countLabel =
    shown !== undefined && shown < total
      ? `${shown} de ${total} registros`
      : `${total} ${total === 1 ? "registro" : "registros"}`;
  parts.push(countLabel);

  const cleanAction = action?.trim();
  const cleanQuery = q?.trim();
  const cleanFrom = from?.trim();
  const cleanTo = to?.trim();

  if (cleanAction) parts.push(`Acción: ${cleanAction}`);
  if (cleanQuery) parts.push(`Búsqueda: «${cleanQuery}»`);
  if (cleanFrom && cleanTo) {
    parts.push(`Rango: ${cleanFrom} a ${cleanTo}`);
  } else if (cleanFrom) {
    parts.push(`Desde: ${cleanFrom}`);
  } else if (cleanTo) {
    parts.push(`Hasta: ${cleanTo}`);
  }

  if (!cleanAction && !cleanQuery && !cleanFrom && !cleanTo) {
    parts.push("Sin filtros aplicados");
  }

  return parts.join(" · ");
}

/** Construye los metadatos impresos estandarizados de la tabla de auditoría del panel. */
export function buildAuditPrintMeta(params: {
  action?: string;
  q?: string;
  from?: string;
  to?: string;
  total: number;
  shown?: number;
}): PrintDocumentMeta {
  return {
    eyebrow: "Panel de administración · Auditoría",
    title: "Registro de auditoría",
    subtitle: formatAuditFilterSummary(params),
  };
}
