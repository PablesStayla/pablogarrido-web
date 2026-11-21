#!/usr/bin/env node
/* Escaneo de secretos de alta precisión sobre archivos versionados.
   No reemplaza a gitleaks/trufflehog en profundidad; evita meterse a prod
   con patrones ruidosos fallando CI por falsos positivos. */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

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
  /^pnpm-lock\.yaml$/,
  /\.svg$/,
  /^public\//,
  /\/public\//,
  /^\.github\/workflows\/lighthouse\.yml$/,
];
const TEXT_EXT = /\.(c?js|mjs|ts|tsx|json|ya?ml|toml|css|html?|py|sh|sql|txt|env(\..*)?)$/i;

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean);

const findings = [];
for (const file of files) {
  if (SKIP.some((re) => re.test(file))) continue;
  if (!TEXT_EXT.test(file)) continue;
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    for (const { name, re } of PATTERNS) {
      if (re.test(lines[i])) findings.push(`${file}:${i + 1} — ${name}`);
    }
  }
}

if (findings.length) {
  console.error(`Posibles secretos encontrados:\n${findings.map((f) => `  ${f}`).join("\n")}`);
  console.error(
    "\nSi es un falso positivo, mueve el ejemplo a docs/ o añade la ruta a SKIP con justificación.",
  );
  process.exit(1);
}
console.log(`check-secrets: ${files.length} archivos versionados, 0 hallazgos`);
