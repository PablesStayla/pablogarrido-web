/**
 * @file check-new-coverage.mjs
 * @description Candado de cobertura diferencial: exige ≥80 % de líneas y de
 * ramas nuevas sobre coverage/coverage-final.json (Istanbul), comparando con el
 * merge-base de la referencia indicada.
 *
 * uso: node scripts/check-new-coverage.mjs --base <ref> [--coverage <archivo>]
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";

export const THRESHOLD = 80;
export const DEFAULT_COVERAGE = "coverage/coverage-final.json";

const FLAGS = new Set(["--base", "--coverage"]);
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs", ".cjs"]);
const SCRIPT_EXTENSIONS = new Set([".js", ".mjs", ".cjs"]);
const SKIP_SEGMENTS = new Set([
  "node_modules",
  ".next",
  "public",
  "__tests__",
  "tests",
  "generated",
  "__generated__",
]);
const NON_EXECUTABLE_NODES = new Set([
  "TSInterfaceDeclaration",
  "TSTypeAliasDeclaration",
  "TSDeclareFunction",
  "EmptyStatement",
]);
const HUNK_RE = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
const SIMPLE_ESCAPES = {
  t: "\t",
  n: "\n",
  r: "\r",
  b: "\b",
  f: "\f",
  v: "\v",
  a: "\x07",
  "\\": "\\",
  '"': '"',
};

// ————— Rutas y clasificación de archivos —————

function safeSegments(file) {
  if (typeof file !== "string" || file.length === 0) return null;
  const segments = file.split("/");
  return segments.includes("..") ? null : segments;
}

function isSkipped(segments) {
  return segments.some((segment) => SKIP_SEGMENTS.has(segment));
}

function isExcludedName(base) {
  return (
    /\.(test|spec)\.[^.]+$/.test(base) || /\.d\.(ts|mts)$/.test(base) || /\.generated\./.test(base)
  );
}

function allowedExtensions(file) {
  if (file.startsWith("scripts/")) return SCRIPT_EXTENSIONS;
  if (file.startsWith("src/")) return SOURCE_EXTENSIONS;
  return /^apps\/[^/]+\/src\//.test(file) ? SOURCE_EXTENSIONS : null;
}

function isSourceFile(file) {
  const segments = safeSegments(file);
  if (!segments) return false;
  if (isSkipped(segments)) return false;
  const base = segments.at(-1);
  if (isExcludedName(base)) return false;
  const allowed = allowedExtensions(file);
  return allowed ? allowed.has(path.extname(base)) : false;
}

// ————— Lectura del diff —————

function createState() {
  return { changes: new Map(), file: null, oldLeft: 0, newLeft: 0, newLine: 0 };
}

function pushText(bytes, text) {
  for (const byte of Buffer.from(text, "utf8")) bytes.push(byte);
}

function appendEscape(body, index, bytes) {
  const char = body[index];
  if (char !== "\\") {
    pushText(bytes, char);
    return 1;
  }
  const next = body[index + 1] ?? "";
  if (/[0-7]/.test(next)) {
    bytes.push(Number.parseInt(body.slice(index + 1, index + 4), 8) & 0xff);
    return 4;
  }
  pushText(bytes, SIMPLE_ESCAPES[next] ?? next);
  return 2;
}

function decodeQuoted(raw) {
  const body = raw.slice(1, raw.lastIndexOf('"'));
  const bytes = [];
  for (let index = 0; index < body.length; ) {
    index += appendEscape(body, index, bytes);
  }
  return Buffer.from(bytes).toString("utf8");
}

function normalizePath(raw) {
  const value = raw.startsWith('"') ? decodeQuoted(raw) : raw;
  const clean = value.replace(/^[ab]\//, "").trim();
  return clean === "/dev/null" ? null : clean;
}

function applyHunkHeader(state, line) {
  const match = HUNK_RE.exec(line);
  if (!match) return;
  state.oldLeft = match[1] === undefined ? 1 : Number(match[1]);
  state.newLeft = match[3] === undefined ? 1 : Number(match[3]);
  state.newLine = Number(match[2]);
}

function handleHeader(state, line) {
  if (line.startsWith("@@")) {
    applyHunkHeader(state, line);
    return;
  }
  if (line.startsWith("+++ ")) state.file = normalizePath(line.slice(4).trim());
}

function addLine(state, line) {
  if (!isSourceFile(state.file)) return;
  const lines = state.changes.get(state.file) ?? new Set();
  lines.add(line);
  state.changes.set(state.file, lines);
}

function consumeAddition(state) {
  if (state.file) addLine(state, state.newLine);
  state.newLine += 1;
  state.newLeft -= 1;
}

function consumeHunk(state, line) {
  if (line.length === 0) return;
  if (line.startsWith("\\")) return;
  if (line.startsWith("+")) return consumeAddition(state);
  if (line.startsWith("-")) {
    state.oldLeft -= 1;
    return;
  }
  state.newLine += 1;
  state.newLeft -= 1;
  state.oldLeft -= 1;
}

function inHunk(state) {
  return state.oldLeft > 0 || state.newLeft > 0;
}

/** Convierte un parche unificado en `Map<archivo, Set<línea nueva>>`. */
export function parseDiff(patch) {
  const state = createState();
  for (const raw of patch.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (inHunk(state)) consumeHunk(state, line);
    else handleHeader(state, line);
  }
  return state.changes;
}

// ————— Validación del reporte Istanbul —————

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function validPosition(position) {
  return isPlainObject(position) && Number.isInteger(position.line) && position.line >= 1;
}

function validRange(range) {
  return isPlainObject(range) && validPosition(range.start) && validPosition(range.end);
}

function hasStatementMaps(entry) {
  return isPlainObject(entry.statementMap) && isPlainObject(entry.s);
}

function invalidStatement(entry, id, range) {
  return !validRange(range) || !isCount(entry.s[id]);
}

function statementIssues(entry) {
  if (!hasStatementMaps(entry)) return ["mapas de statements"];
  const issues = [];
  for (const [id, range] of Object.entries(entry.statementMap)) {
    if (invalidStatement(entry, id, range)) issues.push(`statement ${id}`);
  }
  return issues;
}

/** Rama implícita del `if` sin `else`: v8 la emite sin rango de línea. */
function isSynthetic(location) {
  return (
    isPlainObject(location) &&
    isPlainObject(location.start) &&
    isPlainObject(location.end) &&
    location.start.line === undefined &&
    location.end.line === undefined
  );
}

function validLocation(location) {
  return isSynthetic(location) || validRange(location);
}

function validLocations(locations) {
  if (!Array.isArray(locations) || locations.length === 0) return false;
  return locations.every(validLocation);
}

function validHits(hits, expected) {
  return Array.isArray(hits) && hits.length === expected && hits.every(isCount);
}

function invalidBranch(branch, hits) {
  return (
    !validRange(branch?.loc) ||
    !validLocations(branch.locations) ||
    !validHits(hits, branch.locations.length)
  );
}

function branchIssues(entry) {
  if (!isPlainObject(entry.branchMap) || !isPlainObject(entry.b)) return ["mapas de ramas"];
  const issues = [];
  for (const [id, branch] of Object.entries(entry.branchMap)) {
    if (invalidBranch(branch, entry.b[id])) issues.push(`rama ${id}`);
  }
  return issues;
}

function normalizeEntry(entry, file) {
  if (!isPlainObject(entry)) return { error: `${file}: datos corruptos (entrada no es objeto)` };
  const issues = [...statementIssues(entry), ...branchIssues(entry)];
  if (issues.length > 0) return { error: `${file}: datos corruptos (${issues.join(", ")})` };
  return { entry };
}

function normalizeReportPath(key, root) {
  const slashed = key.replaceAll("\\", "/");
  const base = root.replaceAll("\\", "/").replace(/\/$/, "");
  if (slashed.toLowerCase().startsWith(`${base.toLowerCase()}/`))
    return slashed.slice(base.length + 1);
  return slashed.replace(/^\.\//, "");
}

function normalizeCoverage(report, root) {
  if (!isPlainObject(report))
    return { error: "reporte de cobertura corrupto: se esperaba un objeto JSON" };
  const byFile = new Map();
  const errors = [];
  for (const [key, entry] of Object.entries(report)) {
    const file = normalizeReportPath(key, root);
    const failure = normalizeEntry(entry, file);
    if (failure.error) errors.push(failure.error);
    else byFile.set(file, entry);
  }
  return { byFile, errors };
}

// ————— Análisis de la fuente —————

function parseProgram(source) {
  try {
    return parse(source, { sourceType: "unambiguous", plugins: ["jsx", "typescript"] }).program;
  } catch {
    return null;
  }
}

// Una reexportación (`export { a } from "./x"`, `export * from "./x"`) no genera
// sentencias en V8/Istanbul: un barril solo de reexportaciones no es ejecutable.
function isExecutableNamedExport(node) {
  if (node.declaration) return isExecutableNode(node.declaration);
  if (node.source) return false;
  return node.exportKind !== "type";
}

const EXECUTABLE_HANDLERS = new Map([
  ["ExportNamedDeclaration", isExecutableNamedExport],
  ["ExportAllDeclaration", () => false],
  ["ExportDefaultDeclaration", () => true],
  ["ImportDeclaration", (node) => node.importKind !== "type"],
  ["VariableDeclaration", () => true],
  ["FunctionDeclaration", () => true],
  ["ClassDeclaration", () => true],
  ["TSEnumDeclaration", () => true],
  ["TSModuleDeclaration", () => true],
  ["ExpressionStatement", () => true],
]);

function isExecutableNode(node) {
  if (node.declare) return false;
  if (NON_EXECUTABLE_NODES.has(node.type)) return false;
  const handler = EXECUTABLE_HANDLERS.get(node.type);
  return handler ? handler(node) : true;
}

function hasExecutableBody(program) {
  return program.body.some(isExecutableNode);
}

function isQuote(char) {
  return char === '"' || char === "'" || char === "`";
}

function openBlock(index, state) {
  state.inBlock = true;
  return { index: index + 2, code: false };
}

function advanceString(text, index, state) {
  const char = text[index];
  if (char === "\\") return { index: index + 2, code: true };
  if (char !== state.quote) return { index: index + 1, code: true };
  state.quote = null;
  return { index: index + 1, code: true };
}

function advanceBlock(text, index, state) {
  if (text.startsWith("*/", index)) {
    state.inBlock = false;
    return { index: index + 2, code: false };
  }
  return { index: index + 1, code: false };
}

function advancePlain(text, index, state) {
  const char = text[index];
  if (isQuote(char)) {
    state.quote = char;
    return { index: index + 1, code: true };
  }
  return { index: index + 1, code: char.trim().length > 0 };
}

function advanceCode(text, index, state) {
  if (text.startsWith("//", index)) return { index: text.length, code: false };
  if (text.startsWith("/*", index)) return openBlock(index, state);
  return advancePlain(text, index, state);
}

function advance(text, index, state) {
  if (state.quote) return advanceString(text, index, state);
  if (state.inBlock) return advanceBlock(text, index, state);
  return advanceCode(text, index, state);
}

function resetLineState(state) {
  if (state.quote === "'" || state.quote === '"') state.quote = null;
}

function scanLine(text, state) {
  resetLineState(state);
  let code = false;
  let index = 0;
  while (index < text.length) {
    const step = advance(text, index, state);
    code = code || step.code;
    index = step.index;
  }
  return code;
}

function executableLines(source) {
  const lines = new Set();
  const state = { inBlock: false, quote: null };
  source.split("\n").forEach((text, index) => {
    if (scanLine(text, state)) lines.add(index + 1);
  });
  return lines;
}

// ————— Líneas y ramas cubiertas —————

function coversLine(range, line) {
  return range.start.line <= line && line <= range.end.line;
}

function isInner(candidate, best, hits) {
  const [candidateId, candidateRange] = candidate;
  const [bestId, bestRange] = best;
  if (candidateRange.start.line !== bestRange.start.line) {
    return candidateRange.start.line > bestRange.start.line;
  }
  if (candidateRange.end.line !== bestRange.end.line) {
    return candidateRange.end.line < bestRange.end.line;
  }
  return hits[candidateId] > hits[bestId];
}

function toStatement([id, range], hits) {
  return { key: range.start.line, covered: hits[id] > 0, startLine: range.start.line };
}

function pickInner(candidates, hits) {
  let best = null;
  for (const candidate of candidates) {
    if (best === null || isInner(candidate, best, hits)) best = candidate;
  }
  return best;
}

function innermostStatement(entry, line) {
  const candidates = Object.entries(entry.statementMap).filter(([, range]) =>
    coversLine(range, line),
  );
  const best = pickInner(candidates, entry.s);
  return best ? toStatement(best, entry.s) : null;
}

function addUnit(units, entry, file, line, executable) {
  if (!executable.has(line)) return;
  const statement = innermostStatement(entry, line);
  if (!statement) return;
  const existing = units.get(statement.startLine);
  if (existing) {
    existing.covered = existing.covered || statement.covered;
    return;
  }
  units.set(statement.startLine, { file, covered: statement.covered, line });
}

function lineUnits(entry, file, changedLines, executable) {
  const units = new Map();
  const lines = [...changedLines].sort((a, b) => a - b);
  for (const line of lines) addUnit(units, entry, file, line, executable);
  return [...units.values()];
}

function rangeIntersects(range, changedLines) {
  for (let line = range.start.line; line <= range.end.line; line += 1) {
    if (changedLines.has(line)) return true;
  }
  return false;
}

function branchApplies(branch, location, changedLines) {
  if (rangeIntersects(branch.loc, changedLines)) return true;
  if (isSynthetic(location)) return false;
  return rangeIntersects(location, changedLines);
}

function branchRange(branch, location) {
  return validRange(location) ? location : branch.loc;
}

function branchUnits(entry, file, changedLines) {
  const units = [];
  for (const [id, branch] of Object.entries(entry.branchMap)) {
    const hits = entry.b[id];
    branch.locations.forEach((location, index) => {
      if (!branchApplies(branch, location, changedLines)) return;
      const range = branchRange(branch, location);
      units.push({
        file,
        covered: hits[index] > 0,
        line: range.start.line,
        endLine: range.end.line,
        branch: id,
        index,
      });
    });
  }
  return units;
}

// ————— Evaluación —————

function percent(covered, total) {
  return total === 0 ? 0 : Number(((covered * 100) / total).toFixed(2));
}

function collectStats(units, describe) {
  const covered = units.filter((unit) => unit.covered).length;
  return {
    covered,
    total: units.length,
    percent: percent(covered, units.length),
    uncovered: units.filter((unit) => !unit.covered).map(describe),
  };
}

function withinThreshold(stats) {
  return stats.total === 0 || stats.covered * 100 >= stats.total * THRESHOLD;
}

function summarize({ errors, lineUnits: lines, branchUnits: branches }) {
  const lineStats = collectStats(lines, (unit) => ({ file: unit.file, line: unit.line }));
  const branchStats = collectStats(branches, (unit) => ({
    file: unit.file,
    line: unit.line,
    endLine: unit.endLine,
    branch: unit.branch,
    index: unit.index,
  }));
  const ok = errors.length === 0 && withinThreshold(lineStats) && withinThreshold(branchStats);
  return { ok, errors, lines: lineStats, branches: branchStats };
}

function invalidReport(message) {
  return summarize({ errors: [message], lineUnits: [], branchUnits: [] });
}

function loadProgram(file, source) {
  if (typeof source !== "string") return { error: `${file}: no existe la fuente en disco` };
  const program = parseProgram(source);
  if (!program) return { error: `${file}: sintaxis inválida en la fuente` };
  return { program };
}

function hasStatements(entry) {
  return Object.keys(entry.statementMap).length > 0;
}

function instrumentationError(file, entry) {
  if (!entry) return `${file}: falta instrumentación de cobertura`;
  if (hasStatements(entry)) return null;
  return `${file}: falta instrumentación de cobertura`;
}

function evaluateFile({ file, changedLines, entry, source }) {
  const loaded = loadProgram(file, source);
  if (loaded.error) return { errors: [loaded.error] };
  if (!hasExecutableBody(loaded.program)) return { lines: [], branches: [] };
  const missing = instrumentationError(file, entry);
  if (missing) return { errors: [missing] };
  return {
    lines: lineUnits(entry, file, changedLines, executableLines(source)),
    branches: branchUnits(entry, file, changedLines),
  };
}

/**
 * Evalúa la cobertura de las líneas y ramas nuevas.
 * Devuelve `{ ok, errors, lines, branches }` con totales agregados.
 */
export function evaluateCoverage({ changes, coverage, sources, root }) {
  const report = normalizeCoverage(coverage, root);
  if (report.error) return invalidReport(report.error);
  const errors = [...report.errors];
  const lineUnits = [];
  const branchUnits = [];
  for (const [file, changedLines] of changes) {
    const outcome = evaluateFile({
      file,
      changedLines,
      entry: report.byFile.get(file),
      source: sources.get(file),
    });
    if (outcome.errors) errors.push(...outcome.errors);
    else {
      lineUnits.push(...outcome.lines);
      branchUnits.push(...outcome.branches);
    }
  }
  return summarize({ errors, lineUnits, branchUnits });
}

// ————— CLI —————

/** Archivos que Vitest instrumenta (ver vitest.config.ts). */
export function isInstrumented(file) {
  if (file.startsWith("src/components/")) return false;
  if (file.startsWith("src/")) return true;
  if (/^apps\/[^/]+\/src\/.*\.ts$/.test(file) && !file.endsWith(".d.ts")) return true;
  return /^scripts\/.*\.(js|mjs|cjs)$/.test(file);
}

function instrumentedChanges(changes) {
  const filtered = new Map();
  for (const [file, lines] of changes) {
    if (isInstrumented(file)) filtered.set(file, lines);
  }
  return filtered;
}

function isValue(value) {
  return typeof value === "string" && value.length > 0 && !value.startsWith("-");
}

function consumeFlag(argv, index, options, seen) {
  const flag = argv[index];
  const value = argv[index + 1];
  if (!FLAGS.has(flag)) throw new Error(`argumento no reconocido: ${flag}`);
  if (!isValue(value)) throw new Error(`falta el valor de ${flag}`);
  if (seen.has(flag)) throw new Error(`opción repetida: ${flag}`);
  seen.add(flag);
  options[flag.slice(2)] = value;
  return index + 2;
}

export function parseArgs(argv) {
  const options = { coverage: DEFAULT_COVERAGE };
  const seen = new Set();
  for (let index = 0; index < argv.length; ) {
    index = consumeFlag(argv, index, options, seen);
  }
  if (!options.base)
    throw new Error("falta --base (referencia de comparación, sin valor por defecto)");
  return options;
}

function gitError(args, error) {
  const detail = (error.stderr ?? "").toString().trim() || error.message;
  return new Error(`git ${args[0]} falló: ${detail}`);
}

function git(args, cwd = process.cwd()) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 64 * 1024 * 1024,
    }).trim();
  } catch (error) {
    throw gitError(args, error);
  }
}

function resolveBase(root, base) {
  try {
    return git(["rev-parse", "--verify", "--end-of-options", `${base}^{commit}`], root);
  } catch {
    throw new Error(`referencia base inválida: ${base}`);
  }
}

function readReport(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    throw new Error(`no se pudo leer el reporte de cobertura: ${file}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`JSON inválido en el reporte de cobertura: ${file}`);
  }
}

function readSources(changes, root) {
  const sources = new Map();
  for (const file of changes.keys()) {
    const absolute = path.join(root, file);
    if (fs.existsSync(absolute)) sources.set(file, fs.readFileSync(absolute, "utf8"));
  }
  return sources;
}

function reportResult(result) {
  for (const error of result.errors) console.error(`[cobertura-nueva] ERROR: ${error}`);
  for (const item of result.lines.uncovered) {
    console.error(`[cobertura-nueva] ERROR: ${item.file}:${item.line} sin cubrir (línea nueva)`);
  }
  for (const item of result.branches.uncovered) {
    console.error(
      `[cobertura-nueva] ERROR: ${item.file}:${item.line} rama ${item.branch}[${item.index}] sin cubrir`,
    );
  }
  const summary = `líneas ${result.lines.covered}/${result.lines.total} (${result.lines.percent} %) · ramas ${result.branches.covered}/${result.branches.total} (${result.branches.percent} %)`;
  console.log(`[cobertura-nueva] ${result.ok ? "OK" : "FALLO"}: ${summary}`);
}

function run({ base, coverage }) {
  const root = git(["rev-parse", "--show-toplevel"]);
  const reference = resolveBase(root, base);
  const mergeBase = git(["merge-base", reference, "HEAD"], root);
  const patch = git(["diff", "--unified=0", "--no-renames", mergeBase, "HEAD", "--"], root);
  const report = readReport(coverage);
  const changes = instrumentedChanges(parseDiff(patch));
  const sources = readSources(changes, root);
  const result = evaluateCoverage({ changes, coverage: report, sources, root });
  reportResult(result);
  return result.ok ? 0 : 1;
}

export function main(argv = process.argv.slice(2)) {
  try {
    return run(parseArgs(argv));
  } catch (error) {
    console.error(`[cobertura-nueva] ${error.message}`);
    return 2;
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exitCode = main();
