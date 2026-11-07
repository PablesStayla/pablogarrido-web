/**
 * Renderiza el subconjunto de Markdown que usan las fichas públicas de curso,
 * sin dependencias:
 *
 * - Títulos `#`, `##`, `###` → `<h2>`, `<h3>`, `<h4>` (la página ya tiene su `<h1>`).
 * - Listas con `-`/`*` (`<ul>`) o `1.` (`<ol>`).
 * - Párrafos separados por línea en blanco; las líneas seguidas se unen con espacio.
 * - En línea: `**negrita**` y `*cursiva*`.
 *
 * Todo el texto se escapa (`<`, `>`, `&`, `"`) antes de aplicar el formato en
 * línea, así que el resultado es seguro para `dangerouslySetInnerHTML`.
 */
export function renderCourseMarkdown(md: string): string {
  const html: string[] = [];
  let paragraph: string[] = [];
  // `as`: con una anotación, TS estrecharía `list` a `null` sin ver los cierres que la reasignan.
  let list = null as { tag: "ul" | "ol"; items: string[] } | null;

  const flushParagraph = () => {
    if (paragraph.length > 0) html.push(`<p>${inline(paragraph.join(" "))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) {
      const items = list.items.map((item) => `<li>${inline(item)}</li>`).join("");
      html.push(`<${list.tag}>${items}</${list.tag}>`);
    }
    list = null;
  };

  for (const raw of md.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);

    if (!line) {
      flushParagraph();
      flushList();
    } else if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length + 1;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    } else if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? "ul" : "ol";
      if (list?.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      list.items.push((bullet ?? numbered)?.[1] ?? "");
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();

  return html.join("");
}

/**
 * Quita el título `# …` inicial cuando repite el del curso: la página ya lo
 * muestra como `<h1>` y, si no, aparecería dos veces seguidas.
 */
export function withoutLeadingTitle(md: string, title: string): string {
  const match = /^\s*#[ \t]+(.+?)[ \t]*(?:\r?\n|$)/.exec(md);
  if (!match || match[1].toLowerCase() !== title.trim().toLowerCase()) return md;
  return md.slice(match[0].length);
}

function inline(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(?=\S)(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(?=\S)([^*]+?)\*/g, "<em>$1</em>");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
