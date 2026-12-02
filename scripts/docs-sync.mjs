import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Bloques de documentación viva: contenido generado entre marcadores.
// Formato: <!-- BEGIN:docs-sync:<bloque> --> … <!-- END:docs-sync:<bloque> -->

export const beginMarker = (name) => `<!-- BEGIN:docs-sync:${name} -->`;
export const endMarker = (name) => `<!-- END:docs-sync:${name} -->`;

const countOccurrences = (text, needle) => text.split(needle).length - 1;

/** Exactamente un BEGIN y un END por bloque. */
function assertMarcadoresUnicos(name, begins, ends) {
  if (begins === 0 || ends === 0) {
    throw new Error(`falta el bloque "${name}" (BEGIN=${begins}, END=${ends})`);
  }
  if (begins > 1 || ends > 1) {
    throw new Error(`bloque "${name}" duplicado (BEGIN=${begins}, END=${ends})`);
  }
}

/** Contenido entre marcadores con el fin de línea del documento (CRLF o LF). */
function cuerpoDeBloque(text, content) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  return content.length > 0 ? `${eol}${content.replace(/\r\n?|\n/g, eol)}${eol}` : eol;
}

export function replaceBlock(text, name, content) {
  const begin = beginMarker(name);
  const end = endMarker(name);
  assertMarcadoresUnicos(name, countOccurrences(text, begin), countOccurrences(text, end));
  const from = text.indexOf(begin);
  const endIndex = text.indexOf(end);
  if (endIndex < from) {
    throw new Error(`bloque "${name}" con marcadores invertidos`);
  }
  const to = endIndex + end.length;
  return text.slice(0, from) + begin + cuerpoDeBloque(text, content) + end + text.slice(to);
}

function leerDoc(filePath) {
  try {
    return { text: readFileSync(filePath, "utf8"), error: null };
  } catch (error) {
    return { text: null, error: `${filePath}: no se pudo leer (${error.message})` };
  }
}

/** Reemplaza cada bloque; un bloque roto se reporta y no impide los demás. */
function aplicarBloques(filePath, text, blocks) {
  const problems = [];
  let next = text;
  for (const { name, content } of blocks) {
    try {
      next = replaceBlock(next, name, content);
    } catch (error) {
      problems.push(`${filePath} [${name}]: ${error.message}`);
    }
  }
  return { next, problems };
}

export function syncFile({ filePath, blocks, write }) {
  const leido = leerDoc(filePath);
  if (leido.error) return { changed: false, problems: [leido.error] };
  const { next, problems } = aplicarBloques(filePath, leido.text, blocks);
  const changed = next !== leido.text;
  if (changed && write) writeFileSync(filePath, next, "utf8");
  return { changed, problems };
}

// ————— Mapas curados (una entrada por script/variable/paquete; si falta, check falla) —————

export const SCRIPT_DOCS = {
  dev: "Servidor público de desarrollo en :3000",
  "dev:admin": "Servidor administrativo en :3001",
  build: "Compilar por separado ambas aplicaciones Next.js",
  start: "Servidor de producción en :3000",
  "type-check": "TypeScript estricto en web y admin",
  test: "Pruebas unitarias (Vitest)",
  "test:watch": "Pruebas unitarias en modo watch",
  lint: "Biome: lint + formato (src, apps, scripts, tests)",
  "lint:fix": "Biome con corrección automática",
  format: "Biome: solo formato",
  "check:agents": "Verificación multiagente (AGENTS.md, adaptadores, skills, packageManager pnpm)",
  "check:scripts":
    "Verificar scripts (sintaxis de todos los .mjs + importación de los módulos curados)",
  "check:split": "Comprobar aislamiento de rutas y archivos comunes de ambas aplicaciones",
  "check:secrets":
    "Escaneo de secretos de alta precisión sobre archivos versionados (complementa gitleaks en CI)",
  "check:complexity":
    "Complejidad ciclomática por función (1–5): falla ante errores nuevos o peores que la línea base heredada + avisos de tamaño, anidamiento y parámetros",
  "check:complexity:baseline":
    "Regenerar scripts/complexity-baseline.json (solo tras pagar deuda; nunca para aceptar errores nuevos)",
  "check:new-coverage":
    "Cobertura diferencial de líneas y ramas nuevas ≥ 80 % frente a origin/main (requiere coverage-final.json; en CI bloquea cada PR contra su rama base)",
  "db:generate": "Generar migración Drizzle",
  "db:studio": "Drizzle Studio (explorar la BD)",
  "db:reset": "Deshabilitado para PostgreSQL (no borrar datos remotos)",
  "db:test:up":
    "Levantar PostgreSQL desechable local pegm_e2e en Docker (compose.test.yml, mismo servicio que el CI)",
  "db:test:down": "Bajar el PostgreSQL de pruebas local y descartar sus datos",
  "test:e2e": "Suite E2E (web :3100, admin :3101 y BD aislada)",
  "evals:run": "Motor de evals de agentes (run/validate/baseline)",
  "evals:report": "Generar informes de evals (evals/reports/)",
  "cv:pdf": "Regenerar el PDF público del CV (requiere dev activo)",
  "docs:sync": "Regenerar los bloques de documentación viva",
  "docs:check": "Verificar la documentación viva (candado de CI)",
  prepare: "Instalar los hooks de pre-commit y pre-push (lefthook)",
  "test:coverage":
    "Pruebas unitarias con cobertura (v8, reporte texto + JSON para el candado diferencial)",
  "check:circular": "Detectar importaciones circulares reales entre módulos (resuelve el alias @/)",
  dup: "Detectar código duplicado: clones de 30+ líneas / 100+ tokens (jscpd)",
  "check:metrics":
    "Métricas enterprise locales: sin circulares + duplicación ≤ 1 % + complejidad ≤ 5",
  "totp:generate": "Generar un secreto TOTP base32 + URI para el autenticador del panel",
  "ingest:assistant":
    "Reingerir el corpus del asistente IA (RAG) y regenerar embeddings en assistant_chunks",
};

export const ENV_DOCS = {
  DATABASE_URL: "URL privada PostgreSQL de Supabase (solo servidor Node.js)",
  DATABASE_SSL_CA: "Certificado CA PEM para verificar TLS de Supabase (público, solo servidor)",
  DATABASE_MIGRATION_URL: "Conexión privilegiada exclusiva para migraciones DDL",
  AUTH_SECRET: "Secreto para firmar sesiones del admin; obligatorio en producción",
  ADMIN_EMAIL: "Correo administrador inicial; solo el proyecto admin",
  ADMIN_PASSWORD: "Contraseña administrador inicial; solo el proyecto admin",
  RATE_LIMIT_SECRET: "Clave HMAC para rate-limit público; nunca publicar",
  CONTACT_RATE_LIMIT_PER_HOUR:
    "Límite por hora de mensajes del formulario de contacto por IP (opcional; entero ≥ 1, defecto 5)",
  MP_ACCESS_TOKEN:
    "Token de acceso de Mercado Pago para Checkout Pro (opcional; sin él la compra en línea queda desactivada)",
  MP_WEBHOOK_SECRET:
    "Clave secreta del webhook de Mercado Pago (opcional; sin ella el webhook responde 503 y las compras quedan pendientes)",
  MP_API_BASE:
    "Base URL de la API de Mercado Pago (opcional; por defecto https://api.mercadopago.com; útil en pruebas)",
  MP_SANDBOX:
    "Redirige el checkout de Mercado Pago a sandbox_init_point con 1 o true (opcional; solo credenciales de prueba, vacío en producción)",
  NEXT_PUBLIC_SITE_URL: "URL del frontend público (sitemap, SEO, canonical)",
  GOOGLE_SITE_VERIFICATION:
    "Token de verificación de Google Search Console (opcional; solo web; emite la meta google-site-verification)",
  NEXT_PUBLIC_PUBLIC_SITE_URL: "URL pública para enlace desde el panel",
  ADMIN_TOTP_SECRET:
    "Secreto TOTP del segundo factor del panel (opcional; `pnpm totp:generate` lo genera)",
  CRON_SECRET: "Bearer que Vercel Cron usa para la purga diaria de analítica",
  LLM_API_KEY:
    "Clave del proveedor OpenAI-compatible para el asistente IA (opcional; sin ella el asistente usa recuperación local)",
  LLM_BASE_URL:
    "Base URL OpenAI-compatible (opcional; por defecto el endpoint OpenAI-compatible de Gemini; admite OpenAI/Groq)",
  LLM_MODEL: "Modelo para el asistente IA (opcional; por defecto gemini-3.5-flash)",
  LLM_EMBEDDING_MODEL:
    "Modelo de embeddings para el RAG del asistente (opcional; por defecto gemini-embedding-001)",
  AI_SUGGEST_API_KEY:
    "Clave del proveedor para el asistente editorial «Mejora IA» (opcional; sin ella, reutiliza LLM_API_KEY; solo admin)",
  AI_SUGGEST_BASE_URL:
    "Base URL OpenAI-compatible solo para Mejora IA (opcional; p. ej. https://integrate.api.nvidia.com/v1 de NVIDIA NIM)",
  AI_SUGGEST_MODEL:
    "Modelo instruct para Mejora IA (opcional; p. ej. meta/llama-3.3-70b-instruct; por defecto LLM_MODEL o gemini-3.5-flash)",
  CACHE_REVALIDATE_SECRET:
    "Secreto HMAC compartido admin↔web para POST /api/revalidate (opcional; sin él el web respeta su TTL de 300 s)",
  WEB_ORIGIN: "URL pública del sitio que el panel avisa al invalidar caché (opcional; solo admin)",
  UPSTASH_REDIS_REST_URL:
    "Base REST de Upstash Redis para rate-limit externo (opcional; sin ella se usa Postgres)",
  UPSTASH_REDIS_REST_TOKEN: "Token REST de Upstash Redis (opcional; par de UPSTASH_REDIS_REST_URL)",
  NEXT_PUBLIC_SENTRY_DSN:
    "DSN público de Sentry (opcional). Sin él el SDK no se inicializa y el build no sube sourcemaps",
  SENTRY_AUTH_TOKEN:
    "Token sólo-build para subir sourcemaps (opcional; con SENTRY_ORG y SENTRY_PROJECT)",
  SENTRY_ORG:
    "Slug de la organización Sentry (opcional; activa subida de sourcemaps junto a las otras dos)",
  SENTRY_PROJECT: "Slug del proyecto Sentry (opcional; como SENTRY_ORG)",
};

export const STACK = [
  {
    pkg: "next",
    name: "Next.js",
    role: "Framework App Router, Server Actions, ISR, proxy (Turbopack)",
  },
  { pkg: "react", name: "React", role: "UI" },
  { pkg: "typescript", name: "TypeScript", role: "Tipado estricto (compilador nativo)" },
  {
    pkg: "tailwindcss",
    name: "Tailwind CSS",
    role: "Estilos con tema claro/oscuro (variables CSS)",
  },
  {
    pkg: "drizzle-orm",
    name: "Drizzle ORM",
    role: "PostgreSQL tipado, migraciones controladas y semilla admin",
  },
  {
    pkg: "pg",
    name: "node-postgres",
    role: "Driver PostgreSQL para Supabase (solo servidor)",
  },
  { pkg: "@biomejs/biome", name: "Biome", role: "Linter + formatter (un solo binario, sin Babel)" },
  {
    pkg: "lefthook",
    name: "lefthook",
    role: "Hooks: pre-commit (docs, scripts, Biome, complejidad) y pre-push (tipos y tests)",
  },
  { pkg: "vitest", name: "Vitest", role: "Tests unitarios" },
  { pkg: "@playwright/test", name: "Playwright", role: "Tests E2E" },
  { pkg: "zod", name: "Zod", role: "Validación de entradas en server actions" },
  { pkg: "jose", name: "jose", role: "JWT HS256 de sesiones (compatible con proxy runtime)" },
  { pkg: null, name: "scrypt", role: "Hash de contraseñas sin dependencias (Node crypto)" },
];

// Variables legítimas que no van en .env.example: las provee el entorno
// (CI, Vercel, Node) o son ajustes internos de scripts/pruebas/analítica avanzada.
export const ENV_INTERNAL = new Set([
  "CI",
  "NEXT_RUNTIME",
  "NODE_ENV",
  "VERCEL",
  "VERCEL_ENV",
  "ANALYTICS_ALLOW_LOCALHOST",
  "ANALYTICS_DISABLED",
  "ANALYTICS_SECRET",
  "CV_BASE_URL",
  "E2E_BASE_URL",
  "E2E_WEB_URL",
  "E2E_ADMIN_URL",
  "PEGM_APP",
  "TEST_DATABASE_URL",
  "MIGRATION_TARGET_URL",
  "PLAYWRIGHT_CHROMIUM_EXECUTABLE",
  "ComSpec",
]);

// ————— Fuentes —————

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".mjs", ".mts"]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  "data",
  "docs",
  "playwright-report",
  "test-results",
]);

/** Ocultos (salvo .env.example) y carpetas de SKIP_DIRS no se recorren. */
function debeOmitirEntrada(entry) {
  const oculto = entry.name.startsWith(".") && entry.name !== ".env.example";
  return oculto || (entry.isDirectory() && SKIP_DIRS.has(entry.name));
}

const rutaHija = (rel, name) => (rel ? `${rel}/${name}` : name);

function walkFiles(root, rel, visit) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) return;
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    if (debeOmitirEntrada(entry)) continue;
    const relChild = rutaHija(rel, entry.name);
    if (entry.isDirectory()) walkFiles(root, relChild, visit);
    else visit(relChild);
  }
}

const ENV_RE = /process\.env\.([A-Za-z_][A-Za-z0-9_]*)/g;
const ENV_DIRS = ["src", "apps", "scripts", "tests"];
const ENV_ROOT_FILES = ["playwright.config.ts", "next.config.ts", "drizzle.config.ts"];

/** Variables declaradas en .env.example (`NOMBRE=`), en orden. */
function envDeclaradas(envExample) {
  const envDeclared = [];
  for (const line of envExample.split(/\r?\n/)) {
    const match = line.match(/^([A-Z][A-Z0-9_]*)=/);
    if (match) envDeclared.push(match[1]);
  }
  return envDeclared;
}

function recolectarEnv(root, rel, envUsage) {
  if (!SOURCE_EXTENSIONS.has(path.extname(rel))) return;
  const text = readFileSync(path.join(root, rel), "utf8");
  for (const match of text.matchAll(ENV_RE)) envUsage.add(match[1]);
}

/** Variables leídas con process.env en el código y en las configs de la raíz. */
function usoDeEnv(root) {
  const envUsage = new Set();
  for (const dir of ENV_DIRS) walkFiles(root, dir, (rel) => recolectarEnv(root, rel, envUsage));
  for (const rel of ENV_ROOT_FILES) {
    if (existsSync(path.join(root, rel))) recolectarEnv(root, rel, envUsage);
  }
  return [...envUsage].sort();
}

/** Página o API a partir de la ruta del archivo; null si no es page.tsx ni route.ts. */
function rutaDeArchivo(rel) {
  if (!(rel.endsWith("page.tsx") || rel.endsWith("route.ts"))) return null;
  const segments = rel
    .split("/")
    .slice(4, -1)
    .filter((seg) => !/^\(.*\)$/.test(seg));
  const url = `/${segments.join("/")}`.replace(/\/$/, "") || "/";
  return { path: url, kind: rel.endsWith("route.ts") ? "API" : "Página" };
}

function rutasDeApps(root) {
  const routes = [];
  for (const app of ["web", "admin"]) {
    walkFiles(root, `apps/${app}/src/app`, (rel) => {
      const ruta = rutaDeArchivo(rel);
      if (ruta) routes.push(ruta);
    });
  }
  return routes.sort((a, b) => a.path.localeCompare(b.path) || a.kind.localeCompare(b.kind));
}

/** Directorios de primer nivel de src/ (lectura directa: incluye ocultos). */
function directoriosSrc(root) {
  const src = path.join(root, "src");
  if (!existsSync(src)) return [];
  return readdirSync(src, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

export function readSources(root) {
  const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const envExample = readFileSync(path.join(root, ".env.example"), "utf8");
  return {
    pkg,
    scriptNames: Object.keys(pkg.scripts ?? {}),
    envDeclared: envDeclaradas(envExample),
    envUsage: usoDeEnv(root),
    routes: rutasDeApps(root),
    srcDirs: directoriosSrc(root),
  };
}

// ————— Renderizadores —————

/** SCRIPT_DOCS y package.json deben coincidir en ambas direcciones. */
function problemasDeScripts(scripts) {
  const problems = [];
  for (const name of scripts) {
    if (!SCRIPT_DOCS[name]) problems.push(`SCRIPT_DOCS: falta la descripción del script "${name}"`);
  }
  for (const name of Object.keys(SCRIPT_DOCS)) {
    if (!scripts.includes(name))
      problems.push(`SCRIPT_DOCS: "${name}" ya no existe como script en package.json`);
  }
  return problems;
}

export function renderCommands(pkg) {
  const scripts = Object.keys(pkg.scripts ?? {});
  const problems = problemasDeScripts(scripts);
  const rows = scripts
    .filter((name) => SCRIPT_DOCS[name])
    .map((name) => `| \`pnpm ${name}\` | ${SCRIPT_DOCS[name]} |`);
  const content = ["| Comando | Descripción |", "|---|---|", ...rows].join("\n");
  return { content, problems };
}

export function renderEnv(envDeclared) {
  const problems = [];
  for (const name of envDeclared) {
    if (!ENV_DOCS[name]) problems.push(`ENV_DOCS: falta la descripción de la variable "${name}"`);
  }
  const rows = envDeclared
    .filter((name) => ENV_DOCS[name])
    .map((name) => `| \`${name}\` | ${ENV_DOCS[name]} |`);
  const content = ["| Variable | Detalle |", "|---|---|", ...rows].join("\n");
  return { content, problems };
}

export function renderRoutes(routes) {
  const rows = routes.map((r) => `| \`${r.path}\` | ${r.kind} |`);
  return ["| Ruta | Tipo |", "|---|---|", ...rows].join("\n");
}

const cleanVersion = (range) => range.replace(/^[\^~>=<\s]+/, "");

/** Fila de la tabla de stack, o el problema si el paquete ya no está. */
function filaDeStack(entry, all) {
  if (entry.pkg === null) return { row: `| ${entry.name} | — | ${entry.role} |` };
  const range = all[entry.pkg];
  if (!range) {
    return { problem: `STACK: "${entry.pkg}" ya no está en package.json (¿tooling cambiado?)` };
  }
  return { row: `| ${entry.name} | ${cleanVersion(range)} | ${entry.role} |` };
}

export function renderStack(pkg) {
  const problems = [];
  const all = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  const rows = [];
  for (const entry of STACK) {
    const { row, problem } = filaDeStack(entry, all);
    if (problem) problems.push(problem);
    else rows.push(row);
  }
  const content = ["| Herramienta | Versión | Rol |", "|---|---|---|", ...rows].join("\n");
  return { content, problems };
}

function usadasSinDeclarar(envDeclared, envUsage) {
  return envUsage
    .filter((name) => !envDeclared.includes(name) && !ENV_INTERNAL.has(name))
    .map(
      (name) =>
        `env: "${name}" se usa en el código pero no está en .env.example (o en ENV_INTERNAL)`,
    );
}

function declaradasSinUso(envDeclared, envUsage) {
  return envDeclared
    .filter((name) => !envUsage.includes(name))
    .map((name) => `env: "${name}" está en .env.example pero no se usa en el código`);
}

export function checkEnvCoverage(envDeclared, envUsage) {
  return [...usadasSinDeclarar(envDeclared, envUsage), ...declaradasSinUso(envDeclared, envUsage)];
}

// ————— Verificadores —————

const PNPM_SUBCOMMANDS = new Set([
  "install",
  "add",
  "remove",
  "exec",
  "dlx",
  "import",
  "update",
  "why",
  "audit",
  "link",
  "store",
  "ff",
  "run",
]);

export function checkPnpmRefs(text, scriptNames) {
  const scripts = new Set(scriptNames);
  const problems = [];
  for (const match of text.matchAll(/\bpnpm\s+(?:run\s+)?([\w:@.-]+)/g)) {
    const name = match[1];
    if (PNPM_SUBCOMMANDS.has(name) || scripts.has(name)) continue;
    problems.push(`pnpm: "${name}" no existe como script en package.json`);
  }
  return problems;
}

const PATH_ROOTS = ["src/", "scripts/", "tests/", "docs/", "drizzle/"];

export function checkPaths(text, root) {
  const problems = [];
  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    let token = match[1].trim();
    if (token.includes(" ")) continue;
    if (!PATH_ROOTS.some((prefix) => token.startsWith(prefix))) continue;
    token = token.replace(/:\d+(?:-\d+)?$/, "").replace(/\/$/, "");
    if (!existsSync(path.join(root, token))) {
      problems.push(`ruta: "${match[1]}" no existe en disco`);
    }
  }
  return problems;
}

export function checkStructure(readmeText, srcDirs) {
  const problems = [];
  const tree = readmeText.match(/## 📁 Estructura[\s\S]*?```([\s\S]*?)```/);
  const block = tree ? tree[1] : "";
  for (const dir of srcDirs) {
    if (!block.includes(`${dir}/`)) {
      problems.push(`estructura: falta "src/${dir}/" en el árbol del README`);
    }
  }
  return problems;
}

// ————— Orquestación —————

const DOCS = [
  { file: "AGENTS.md", blocks: ["commands", "env", "stack"] },
  { file: "README.md", blocks: ["commands", "routes", "stack"] },
  { file: "DEPLOY.md", blocks: ["env"] },
];

const VERIFY_FILES = ["AGENTS.md", "README.md", "DEPLOY.md", ".env.example"];

export function runSync({ root, write }) {
  const sources = readSources(root);
  const commands = renderCommands(sources.pkg);
  const env = renderEnv(sources.envDeclared);
  const stack = renderStack(sources.pkg);
  const content = {
    commands: commands.content,
    env: env.content,
    routes: renderRoutes(sources.routes),
    stack: stack.content,
  };
  const problems = [
    ...commands.problems,
    ...env.problems,
    ...stack.problems,
    ...checkEnvCoverage(sources.envDeclared, sources.envUsage),
  ];
  const changed = [];
  for (const doc of DOCS) {
    const blocks = doc.blocks.map((name) => ({ name, content: content[name] ?? "" }));
    const result = syncFile({ filePath: path.join(root, doc.file), blocks, write });
    problems.push(...result.problems);
    if (result.changed) changed.push(doc.file);
  }
  return { changed, problems };
}

export function runCheck({ root }) {
  const sources = readSources(root);
  const sync = runSync({ root, write: false });
  const problems = [
    ...sync.problems,
    ...sync.changed.map((file) => `${file}: bloque(s) desactualizados — ejecuta "pnpm docs:sync"`),
  ];
  for (const file of VERIFY_FILES) {
    const text = readFileSync(path.join(root, file), "utf8");
    problems.push(...checkPnpmRefs(text, sources.scriptNames));
    problems.push(...checkPaths(text, root));
  }
  problems.push(
    ...checkStructure(readFileSync(path.join(root, "README.md"), "utf8"), sources.srcDirs),
  );
  return problems;
}

function modoSync(root) {
  const { changed, problems } = runSync({ root, write: true });
  console.log(
    changed.length ? `docs-sync: actualizado ${changed.join(", ")}` : "docs-sync: sin cambios",
  );
  for (const problem of problems) console.error(`- ${problem}`);
  return problems.length ? 1 : 0;
}

function modoCheck(root) {
  const problems = runCheck({ root });
  if (problems.length === 0) {
    console.log("docs-sync: documentación en orden");
    return 0;
  }
  for (const problem of problems) console.error(`- ${problem}`);
  return 1;
}

export function main(argv = process.argv.slice(2)) {
  const modeName = argv[0];
  if (modeName !== "sync" && modeName !== "check") {
    console.error("uso: node scripts/docs-sync.mjs <sync|check>");
    return 2;
  }
  return modeName === "sync" ? modoSync(process.cwd()) : modoCheck(process.cwd());
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(main());
