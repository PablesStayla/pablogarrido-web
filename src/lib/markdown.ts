/**
 * Renderiza Markdown muy simple para la ficha pública de un curso.
 *
 * Divide el texto en bloques separados por doble salto de línea (`\n\n`),
 * escapa los caracteres HTML (`<`, `>`, `&`, `"`) y envuelve cada bloque en
 * un párrafo `<p>`. No usa dependencias.
 */
export function renderCourseMarkdown(md: string): string {
  return md
    .split("\n\n")
    .map((block) => `<p>${escapeHtml(block)}</p>`)
    .join("");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
