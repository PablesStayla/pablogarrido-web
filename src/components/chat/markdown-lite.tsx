/**
 * Render enriquecido minimalista y seguro para el asistente IA.
 *
 * SIN `dangerouslySetInnerHTML`: todo son nodos React construidos desde
 * tokens propios. Soporta **negrita**, *cursiva*, `código`, [etiqueta](url)
 * (sólo http/https), listas (`-`, `N.`), bloques de código con ``` y líneas
 * `#` como título. No anida énfasis dentro de énfasis (documentado).
 */
import { Fragment, type ReactNode } from "react";

export type InlineToken =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "italic"; text: string }
  | { kind: "code"; text: string }
  | { kind: "link"; text: string; href: string };

const MASTER = /(\[[^\]\n]+\]\([^)\n]+\)|`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

function tokenFor(part: string): InlineToken {
  if (part.startsWith("[")) {
    const match = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (match && /^https?:\/\//i.test(match[2])) {
      return { kind: "link", text: match[1], href: match[2] };
    }
    return { kind: "text", text: part };
  }
  if (part.startsWith("`")) return { kind: "code", text: part.slice(1, -1) };
  if (part.startsWith("**")) return { kind: "bold", text: part.slice(2, -2) };
  if (part.startsWith("*")) return { kind: "italic", text: part.slice(1, -1) };
  return { kind: "text", text: part };
}

/** Tokeniza en línea. Acepta texto plano de lectura, nada ejecuta. */
export function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  for (const part of text.split(MASTER)) {
    if (part) tokens.push(tokenFor(part));
  }
  return tokens;
}

export type Block =
  | { kind: "code"; code: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; lines: string[] };

function codeBlockFrom(segment: string): Block {
  const newline = segment.indexOf("\n");
  const firstLine = segment.slice(0, newline).trim();
  const fromContent =
    newline > -1 && /^[a-z]+$/i.test(firstLine) ? segment.slice(newline + 1) : segment;
  return { kind: "code", code: fromContent.replace(/^\n+/, "").replace(/\n+$/, "") };
}

type ProseState = {
  paragraph: string[];
  items: string[];
  ordered: boolean;
  blocks: Block[];
};

function flushParagraph(state: ProseState): void {
  if (state.paragraph.length) state.blocks.push({ kind: "paragraph", lines: state.paragraph });
  state.paragraph = [];
}

function flushList(state: ProseState): void {
  if (state.items.length)
    state.blocks.push({ kind: "list", ordered: state.ordered, items: state.items });
  state.items = [];
}

function startItem(state: ProseState, text: string, ordered: boolean): void {
  flushParagraph(state);
  if (state.items.length && state.ordered !== ordered) flushList(state);
  state.ordered = ordered;
  state.items.push(text);
}

function proseBlocks(segment: string): Block[] {
  const state: ProseState = { paragraph: [], items: [], ordered: false, blocks: [] };
  for (const raw of segment.split("\n")) {
    const trimmed = raw.trim();
    const unordered = /^[-•]\s+/.exec(trimmed);
    const numbered = /^(\d+)[.)]\s+/.exec(trimmed);
    const heading = /^#{1,6}\s+/.exec(trimmed);
    if (unordered) {
      startItem(state, trimmed.slice(unordered[0].length), false);
      continue;
    }
    if (numbered) {
      startItem(state, trimmed.slice(numbered[0].length), true);
      continue;
    }
    if (heading) {
      flushParagraph(state);
      flushList(state);
      state.blocks.push({ kind: "heading", text: trimmed.slice(heading[0].length) });
      continue;
    }
    if (trimmed === "") {
      flushParagraph(state);
      flushList(state);
      continue;
    }
    flushList(state);
    state.paragraph.push(raw);
  }
  flushParagraph(state);
  flushList(state);
  return state.blocks;
}

/** Divide el documento en bloques. Determinista y sin efectos laterales. */
export function splitBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  source.split("```").forEach((segment, index) => {
    blocks.push(...(index % 2 === 1 ? [codeBlockFrom(segment)] : proseBlocks(segment)));
  });
  return blocks;
}

const inline = (text: string): ReactNode[] => {
  // El documento del asistente es efímero; las claves se derivan del contenido.
  const seen = new Map<string, number>();
  return parseInline(text).map((token) => {
    const base = `${token.kind}:${token.text}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    const key = count === 1 ? base : `${base}#${count}`;
    switch (token.kind) {
      case "bold":
        return (
          <strong key={key} className="font-semibold text-ink">
            {token.text}
          </strong>
        );
      case "italic":
        return <em key={key}>{token.text}</em>;
      case "code":
        return (
          <code
            key={key}
            className="rounded border border-line bg-bg px-1 py-0.5 font-mono text-[11px] text-ink"
          >
            {token.text}
          </code>
        );
      case "link":
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-accent underline underline-offset-2 transition-opacity hover:opacity-70"
          >
            {token.text}
          </a>
        );
      default:
        return <Fragment key={key}>{token.text}</Fragment>;
    }
  });
};

const blockKey = (prefix: string, block: Block): string => {
  const source =
    block.kind === "list"
      ? block.items.join("|")
      : block.kind === "code"
        ? block.code
        : block.kind === "heading"
          ? block.text
          : block.lines.join("|");
  return `${prefix}${source.length}:${source.slice(0, 40)}`;
};

const lineKey = (line: string): string => `${line.length}:${line.slice(0, 40)}`;

/** <br/> entre líneas con claves únicas por contenido. */
function renderLines(lines: string[]): ReactNode[] {
  const seen = new Map<string, number>();
  const nodes: ReactNode[] = [];
  lines.forEach((line, lineIndex) => {
    const base = lineKey(line);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    nodes.push(
      <Fragment key={count === 1 ? base : `${base}#${count}`}>
        {lineIndex > 0 ? <br /> : null}
        {inline(line)}
      </Fragment>,
    );
  });
  return nodes;
}

/** Monta un bloque; ensamblado determinista sin claves por índice. */
function renderBlock(block: Block): ReactNode {
  switch (block.kind) {
    case "code":
      return (
        <pre
          key={blockKey("code", block)}
          className="max-w-full overflow-x-auto border border-line bg-bg px-3 py-2 font-mono text-[11px] leading-relaxed text-ink"
        >
          <code>{block.code}</code>
        </pre>
      );
    case "list": {
      const listKey = blockKey("list", block);
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag
          key={listKey}
          className={`flex flex-col gap-1 pl-4 ${block.ordered ? "list-decimal" : "list-disc"}`}
        >
          {block.items.map((item) => {
            const itemKey = `${listKey}${lineKey(item)}`;
            return <li key={itemKey}>{inline(item)}</li>;
          })}
        </ListTag>
      );
    }
    case "heading":
      return (
        <p key={blockKey("heading", block)} className="font-serif font-semibold text-ink">
          {inline(block.text)}
        </p>
      );
    case "paragraph":
      return <p key={blockKey("paragraph", block)}>{renderLines(block.lines)}</p>;
  }
}

export function Markdown({ children }: { children: string }) {
  const blocks = splitBlocks(children);
  const seen = new Map<string, number>();
  return (
    <div className="flex flex-col gap-1.5">
      {blocks.map((block) => {
        const base = blockKey("p", block);
        const count = (seen.get(base) ?? 0) + 1;
        seen.set(base, count);
        return (
          <Fragment key={count === 1 ? base : `${base}#${count}`}>{renderBlock(block)}</Fragment>
        );
      })}
    </div>
  );
}
