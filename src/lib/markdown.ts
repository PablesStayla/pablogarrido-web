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
type MarkdownLine =
  | { kind: "empty" }
  | { kind: "heading"; level: number; text: string }
  | { kind: "item"; tag: "ul" | "ol"; text: string }
  | { kind: "text"; text: string };

const HEADING_RE = /^(#{1,3})\s+(.+)$/;
const BULLET_RE = /^[-*]\s+(.+)$/;
const NUMBERED_RE = /^\d+[.)]\s+(.+)$/;

function classifyLine(line: string): MarkdownLine {
  if (!line) return { kind: "empty" };
  const heading = HEADING_RE.exec(line);
  if (heading) return { kind: "heading", level: heading[1].length + 1, text: heading[2] };
  const bullet = BULLET_RE.exec(line);
  if (bullet) return { kind: "item", tag: "ul", text: bullet[1] };
  const numbered = NUMBERED_RE.exec(line);
  if (numbered) return { kind: "item", tag: "ol", text: numbered[1] };
  return { kind: "text", text: line };
}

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
    const line = classifyLine(raw.trim());

    if (line.kind === "empty") {
      flushParagraph();
      flushList();
      continue;
    }
    if (line.kind === "heading") {
      flushParagraph();
      flushList();
      html.push(`<h${line.level}>${inline(line.text)}</h${line.level}>`);
      continue;
    }
    if (line.kind === "item") {
      flushParagraph();
      if (list?.tag !== line.tag) {
        flushList();
        list = { tag: line.tag, items: [] };
      }
      list.items.push(line.text);
      continue;
    }
    flushList();
    paragraph.push(line.text);
  }
  flushParagraph();
  flushList();

  return html.join("");
}

/** Primer párrafo del Markdown convertido en texto plano, para tarjetas de catálogo. */
export function markdownExcerpt(md: string, limit = 180): string {
  const block = md
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .find(
      (part) =>
        part.length > 0 &&
        !/^#{1,6}\s/.test(part) &&
        !/^[-*]\s/.test(part) &&
        !/^\d+[.)]\s/.test(part),
    );
  if (!block) return "";
  const text = block.replace(/\s+/g, " ").replace(/[*_`]/g, "").trim();
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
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
