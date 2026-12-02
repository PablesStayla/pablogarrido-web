/**
 * Detector real de dependencias circulares en runtime para TypeScript/ESM.
 * Resuelve rutas relativas y el alias `@/*` -> `src/*` definido en tsconfig.json,
 * sin depender de madge ni de APIs heredadas incompatibles con TypeScript 7.
 *
 * Uso: node scripts/check-circular.mjs [dir1 dir2 ...]
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "@babel/parser";

const DEFAULT_DIRS = ["src", "apps/web/src", "apps/admin/src"];
const SOURCE_EXTS = new Set([".ts", ".tsx", ".mts", ".mjs"]);
const RESOLVE_EXTS = [".ts", ".tsx", ".mts", ".mjs", ".js", ".jsx"];
const IGNORED_DIRS = new Set(["node_modules", ".next", "dist", "coverage"]);
// Nodos con origen de módulo y la propiedad que marca una importación solo de tipos.
const KIND_PROP = {
  ImportDeclaration: "importKind",
  ExportAllDeclaration: "exportKind",
  ExportNamedDeclaration: "exportKind",
};

function normalizeRel(root, absPath) {
  return path.relative(root, absPath).split(path.sep).join("/");
}

function collectEntry(root, dirRel, entry, out) {
  if (entry.isDirectory()) {
    if (!IGNORED_DIRS.has(entry.name)) collectFiles(root, path.join(dirRel, entry.name), out);
  } else if (SOURCE_EXTS.has(path.extname(entry.name))) {
    out.push(path.join(root, dirRel, entry.name));
  }
}

function collectFiles(root, dirRel, out) {
  const absDir = path.join(root, dirRel);
  if (!fs.existsSync(absDir)) return;
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    collectEntry(root, dirRel, entry, out);
  }
}

function listSourceFiles(root, dirs) {
  const files = [];
  for (const dir of dirs) collectFiles(root, dir, files);
  return files.sort();
}

function parseModuleAst(code, filePath) {
  const isTsx = filePath.endsWith(".tsx") || filePath.endsWith(".jsx");
  return parse(code, {
    sourceType: "module",
    errorRecovery: true,
    plugins: isTsx ? ["typescript", "jsx"] : ["typescript"],
  });
}

function isRuntimeSourceNode(node) {
  const kindProp = KIND_PROP[node.type];
  if (!kindProp || node[kindProp] === "type") return false;
  // `export { x }` sin `from` no genera dependencia entre módulos.
  return node.type !== "ExportNamedDeclaration" || Boolean(node.source);
}

function extractSpecifiers(code, filePath) {
  const ast = parseModuleAst(code, filePath);
  return ast.program.body
    .filter((node) => isRuntimeSourceNode(node) && typeof node.source?.value === "string")
    .map((node) => node.source.value);
}

function isFile(candidate) {
  try {
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

function candidatePaths(basePath) {
  return [
    basePath,
    ...RESOLVE_EXTS.map((ext) => `${basePath}${ext}`),
    ...RESOLVE_EXTS.map((ext) => path.join(basePath, `index${ext}`)),
  ];
}

function tryFileCandidates(basePath) {
  return candidatePaths(basePath).find(isFile) ?? null;
}

function resolveImportPath(root, fromFile, specifier) {
  if (specifier.startsWith("@/")) {
    return tryFileCandidates(path.join(root, "src", specifier.slice(2)));
  }
  if (specifier.startsWith(".")) {
    return tryFileCandidates(path.resolve(path.dirname(fromFile), specifier));
  }
  return null;
}

function buildGraph(root, files) {
  const fileSet = new Set(files.map((f) => normalizeRel(root, f)));
  const graph = new Map();
  for (const absFile of files) {
    const code = fs.readFileSync(absFile, "utf8");
    const deps = extractSpecifiers(code, absFile)
      .map((spec) => resolveImportPath(root, absFile, spec))
      .filter(Boolean)
      .map((target) => normalizeRel(root, target))
      .filter((key) => fileSet.has(key));
    graph.set(normalizeRel(root, absFile), deps);
  }
  return graph;
}

function canonicalCycle(cycle) {
  let minIdx = 0;
  for (let i = 1; i < cycle.length; i += 1) {
    if (cycle[i] < cycle[minIdx]) minIdx = i;
  }
  return [...cycle.slice(minIdx), ...cycle.slice(0, minIdx)];
}

function visitNode(node, state) {
  state.visiting.set(node, state.stack.length);
  state.stack.push(node);
  for (const dep of state.graph.get(node) ?? []) {
    if (state.visiting.has(dep)) {
      const raw = state.stack.slice(state.visiting.get(dep));
      const canon = canonicalCycle(raw);
      state.cycles.set(canon.join(" -> "), canon);
    } else if (!state.visited.has(dep)) {
      visitNode(dep, state);
    }
  }
  state.stack.pop();
  state.visiting.delete(node);
  state.visited.add(node);
}

function detectCycles(graph) {
  const state = {
    graph,
    visited: new Set(),
    visiting: new Map(),
    stack: [],
    cycles: new Map(),
  };
  for (const node of graph.keys()) {
    if (!state.visited.has(node)) visitNode(node, state);
  }
  return [...state.cycles.values()].sort((a, b) => a[0].localeCompare(b[0]));
}

/**
 * Analiza los directorios indicados bajo `root` y devuelve el conteo de archivos
 * y la lista ordenada de ciclos detectados.
 */
export function findCircularDependencies(root = process.cwd(), dirs = DEFAULT_DIRS) {
  const files = listSourceFiles(root, dirs);
  return { fileCount: files.length, cycles: detectCycles(buildGraph(root, files)) };
}

function report(fileCount, cycles) {
  if (cycles.length === 0) {
    console.log(`[circular] OK: ${fileCount} archivos analizados, 0 dependencias circulares.`);
    return 0;
  }
  console.error(`[circular] ERROR: ${cycles.length} dependencia(s) circular(es) detectada(s):`);
  for (const cycle of cycles) {
    console.error(`  - ${[...cycle, cycle[0]].join(" -> ")}`);
  }
  return 1;
}

export function main(argv = process.argv.slice(2), root = process.cwd()) {
  const dirs = argv.length > 0 ? argv : DEFAULT_DIRS;
  const { fileCount, cycles } = findCircularDependencies(root, dirs);
  return report(fileCount, cycles);
}

/** Indica si el módulo se ejecutó como script (y no se importó desde un test). */
export function isDirectRun(entry, moduleUrl) {
  return Boolean(entry) && moduleUrl === pathToFileURL(entry).href;
}

if (isDirectRun(process.argv[1], import.meta.url)) {
  process.exit(main());
}
