#!/usr/bin/env node
/* Escaneo de secretos de alta precisión sobre archivos versionados.
   No reemplaza a gitleaks/trufflehog en profundidad; evita meterse a prod
   con patrones ruidosos fallando CI por falsos positivos. */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PATTERNS = [
  { name: "clave privada PEM", re: /-----BEGIN (?:RSA |OPENSSH |EC |PGP )?PRIVATE KEY-----/ },
  { name: "GitHub token ghp_", re: /\bghp_[A-Za-z0-9]{36,}\b/ },
  { name: "GitHub fine-grained PAT", re: /\bgithub_pat_[A-Za-z0-9_]{22,}\b/ },
  { name: "Google API key (AIza)", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "OpenAI-style API key (sk-)", re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { name: "Slack token (xox*)", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: "SendGrid key (SG.)", re: /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/ },
  { name: "AWS access key id (AKIA)", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "JWT compacto", re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
];

// Rutas excluidas: documentación/ejemplos/fixtures/artefactos generados.
const SKIP = [
  /^docs\//,
  /\.md$/,
  /\.mdx$/,
  /\.example$/,
  /^tests\//,
  /^evals\//,
  /^legacy\//,
  /^scripts\/check-secrets\.mjs$/,
  /^scripts\/check-secrets\.test\.mjs$/,
  /^pnpm-lock\.yaml$/,
  /\.svg$/,
  /^public\//,
  /\/public\//,
  /^\.github\/workflows\/lighthouse\.yml$/,
];
const TEXT_EXT = /\.(c?js|mjs|ts|tsx|json|ya?ml|toml|css|html?|py|sh|sql|txt|env(\..*)?)$/i;
const IGNORED_DIRS = new Set([
  ".git",
  ".next",
  ".playwright-cli",
  ".vercel",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
]);

function isLocalEnvFile(relPath) {
  const base = path.basename(relPath);
  return base.startsWith(".env") && !base.endsWith(".example");
}

function visitEntry(rootDir, currentDir, entry, acc) {
  const fullPath = path.join(currentDir, entry.name);
  if (entry.isDirectory()) {
    if (!IGNORED_DIRS.has(entry.name)) walkWorkspaceFiles(rootDir, fullPath, acc);
    return;
  }
  if (!entry.isFile()) return;
  const rel = path.relative(rootDir, fullPath).split(path.sep).join("/");
  if (!isLocalEnvFile(rel)) acc.push(rel);
}

/** Recorre archivos del repositorio cuando no hay metadatos de Git disponibles. */
export function walkWorkspaceFiles(rootDir, currentDir = rootDir, acc = []) {
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    visitEntry(rootDir, currentDir, entry, acc);
  }
  return acc;
}

/** Obtiene los archivos versionados con git o recurre al recorrido seguro del árbol. */
export function collectTargetFiles(rootDir = process.cwd()) {
  try {
    const out = execFileSync("git", ["ls-files"], {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const tracked = out
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    return { files: tracked, source: "git" };
  } catch {
    return { files: walkWorkspaceFiles(rootDir), source: "filesystem" };
  }
}

export function shouldScanFile(relPath) {
  if (SKIP.some((re) => re.test(relPath))) return false;
  return TEXT_EXT.test(relPath);
}

/** Escanea un texto línea por línea buscando patrones de alta precisión. */
export function scanContent(relPath, text) {
  const findings = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    for (const { name, re } of PATTERNS) {
      if (re.test(lines[i])) findings.push(`${relPath}:${i + 1} — ${name}`);
    }
  }
  return findings;
}

function readUtf8Safe(filePath) {
  try {
    return readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

export function scanWorkspace(rootDir = process.cwd()) {
  const { files, source } = collectTargetFiles(rootDir);
  const findings = [];
  for (const file of files) {
    if (!shouldScanFile(file)) continue;
    const text = readUtf8Safe(path.join(rootDir, file));
    if (text !== null) findings.push(...scanContent(file, text));
  }
  return { count: files.length, source, findings };
}

function main() {
  const { count, source, findings } = scanWorkspace();
  if (findings.length > 0) {
    console.error(`Posibles secretos encontrados:\n${findings.map((f) => `  ${f}`).join("\n")}`);
    console.error(
      "\nSi es un falso positivo, mueve el ejemplo a docs/ o añade la ruta a SKIP con justificación.",
    );
    return 1;
  }
  const label = source === "git" ? "archivos versionados" : "archivos del árbol";
  console.log(`check-secrets: ${count} ${label}, 0 hallazgos`);
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exitCode = main();
