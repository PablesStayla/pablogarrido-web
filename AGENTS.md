# AGENTS.md — Guía para agentes de IA

Instrucciones para cualquier agente (Claude, Codex, Cursor, Gemini…) que trabaje
en este repositorio. Léela completa antes de tocar código.

## El proyecto

Sitio personal de **Pablo — Ingeniero Civil Metalúrgico** (español, estética
minimalista clara con la paleta «Traje» tomada del retrato: blanco camisa, tinta
marino, acento azul real y rojo corbata como señal; serif Fraunces) con panel de
administración propio y laboratorio interactivo de metalurgia.

## Stack (no cambiar de tooling)

Versiones vigentes (generadas desde `package.json`):

<!-- BEGIN:docs-sync:stack -->
| Herramienta | Versión | Rol |
|---|---|---|
| Next.js | 16.4.6 | Framework App Router, Server Actions, ISR, proxy (Turbopack) |
| React | 19.3.1 | UI |
| TypeScript | 7.0.2 | Tipado estricto (compilador nativo) |
| Tailwind CSS | 4.3.5 | Estilos con tema claro/oscuro (variables CSS) |
| Drizzle ORM | 0.45.4 | PostgreSQL tipado, migraciones controladas y semilla admin |
| node-postgres | 8.13.1 | Driver PostgreSQL para Supabase (solo servidor) |
| Biome | 2.6.9 | Linter + formatter (un solo binario, sin Babel) |
| lefthook | 2.2.4 | Hooks: pre-commit (docs, scripts, Biome, complejidad) y pre-push (tipos y tests) |
| Vitest | 5.1.2 | Tests unitarios |
| Playwright | 1.65.1 | Tests E2E |
| Zod | 4.6.7 | Validación de entradas en server actions |
| jose | 6.2.18 | JWT HS256 de sesiones (compatible con proxy runtime) |
| scrypt | — | Hash de contraseñas sin dependencias (Node crypto) |
<!-- END:docs-sync:stack -->

- El tema vive en `src/styles/globals.css` (`@theme` + `.dark`, variables CSS).
- **pnpm** — nunca npm/yarn (gestor fijado en `packageManager`). Workspace con dos apps independientes y código compartido; sin turbo.

## Comandos

<!-- BEGIN:docs-sync:commands -->
| Comando | Descripción |
|---|---|
| `pnpm dev` | Servidor público de desarrollo en :3000 |
| `pnpm dev:admin` | Servidor administrativo en :3001 |
| `pnpm build` | Compilar por separado ambas aplicaciones Next.js |
| `pnpm start` | Servidor de producción en :3000 |
| `pnpm type-check` | TypeScript estricto en web y admin |
| `pnpm test` | Pruebas unitarias (Vitest) |
| `pnpm test:watch` | Pruebas unitarias en modo watch |
| `pnpm test:coverage` | Pruebas unitarias con cobertura (v8, reporte texto + JSON para el candado diferencial) |
| `pnpm lint` | Biome: lint + formato (src, apps, scripts, tests) |
| `pnpm lint:fix` | Biome con corrección automática |
| `pnpm format` | Biome: solo formato |
| `pnpm check:agents` | Verificación multiagente (AGENTS.md, adaptadores, skills, packageManager pnpm) |
| `pnpm check:scripts` | Verificar scripts (sintaxis de todos los .mjs + importación de los módulos curados) |
| `pnpm check:split` | Comprobar aislamiento de rutas y archivos comunes de ambas aplicaciones |
| `pnpm check:secrets` | Escaneo de secretos de alta precisión sobre archivos versionados (complementa gitleaks en CI) |
| `pnpm check:complexity` | Complejidad ciclomática por función (1–5): falla ante errores nuevos o peores que la línea base heredada + avisos de tamaño, anidamiento y parámetros |
| `pnpm check:complexity:baseline` | Regenerar scripts/complexity-baseline.json (solo tras pagar deuda; nunca para aceptar errores nuevos) |
| `pnpm check:new-coverage` | Cobertura diferencial de líneas y ramas nuevas ≥ 80 % frente a origin/main (requiere coverage-final.json; en CI bloquea cada PR contra su rama base) |
| `pnpm check:circular` | Detectar importaciones circulares reales entre módulos (resuelve el alias @/) |
| `pnpm dup` | Detectar código duplicado: clones de 30+ líneas / 100+ tokens (jscpd) |
| `pnpm check:metrics` | Métricas enterprise locales: sin circulares + duplicación ≤ 1 % + complejidad ≤ 5 |
| `pnpm docs:sync` | Regenerar los bloques de documentación viva |
| `pnpm docs:check` | Verificar la documentación viva (candado de CI) |
| `pnpm ingest:assistant` | Reingerir el corpus del asistente IA (RAG) y regenerar embeddings en assistant_chunks |
| `pnpm db:generate` | Generar migración Drizzle |
| `pnpm db:studio` | Drizzle Studio (explorar la BD) |
| `pnpm db:reset` | Deshabilitado para PostgreSQL (no borrar datos remotos) |
| `pnpm db:test:up` | Levantar PostgreSQL desechable local pegm_e2e en Docker (compose.test.yml, mismo servicio que el CI) |
| `pnpm db:test:down` | Bajar el PostgreSQL de pruebas local y descartar sus datos |
| `pnpm test:e2e` | Suite E2E (web :3100, admin :3101 y BD aislada) |
| `pnpm evals:run` | Motor de evals de agentes (run/validate/baseline) |
| `pnpm evals:report` | Generar informes de evals (evals/reports/) |
| `pnpm cv:pdf` | Regenerar el PDF público del CV (requiere dev activo) |
| `pnpm prepare` | Instalar los hooks de pre-commit y pre-push (lefthook) |
| `pnpm totp:generate` | Generar un secreto TOTP base32 + URI para el autenticador del panel |
<!-- END:docs-sync:commands -->

Antes de commitear deben quedar en verde: `lint`, `type-check`, `test` y `docs:check`.

## Base de datos — Supabase PostgreSQL

- `DATABASE_URL` apunta a PostgreSQL vía conexión privada del servidor; nunca se envía al navegador.
- `DATABASE_MIGRATION_URL` es independiente para DDL. Ejecutar migraciones antes de activar la aplicación.
- No aplicar migraciones ni borrar tablas desde una ruta HTTP o durante un `next build`.
- `apps/admin` realiza la semilla de usuarios únicamente cuando la BD ya está migrada.
- `apps/web` no necesita credenciales de administrador, pero sí una clave `RATE_LIMIT_SECRET` distinta para HMAC.
- El schema vive en `src/db/schema.ts`; inicial PG en `drizzle/0000_supabase_postgres.sql`.
- Pruebas con PostgreSQL desechable local `pegm_e2e`, jamás una instancia Supabase de producción.
- Ver `docs/migracion-supabase.md` para la ruta segura y la auditoría pendiente.

## Variables de entorno

Las variables configurables viven en `.env.example` (fuente de verdad); las internas o de plataforma (CI, Vercel, analítica, E2E) quedan como excepción en `ENV_INTERNAL` del motor:

<!-- BEGIN:docs-sync:env -->
| Variable | Detalle |
|---|---|
| `ADMIN_EMAIL` | Correo administrador inicial; solo el proyecto admin |
| `ADMIN_PASSWORD` | Contraseña administrador inicial; solo el proyecto admin |
| `ADMIN_TOTP_SECRET` | Secreto TOTP del segundo factor del panel (opcional; `pnpm totp:generate` lo genera) |
| `AI_SUGGEST_API_KEY` | Clave del proveedor para el asistente editorial «Mejora IA» (opcional; sin ella, reutiliza LLM_API_KEY; solo admin) |
| `AI_SUGGEST_BASE_URL` | Base URL OpenAI-compatible solo para Mejora IA (opcional; p. ej. https://integrate.api.nvidia.com/v1 de NVIDIA NIM) |
| `AI_SUGGEST_MODEL` | Modelo instruct para Mejora IA (opcional; p. ej. meta/llama-3.3-70b-instruct; por defecto LLM_MODEL o gemini-3.5-flash) |
| `AUTH_SECRET` | Secreto para firmar sesiones del admin; obligatorio en producción |
| `CACHE_REVALIDATE_SECRET` | Secreto HMAC compartido admin↔web para POST /api/revalidate (opcional; sin él el web respeta su TTL de 300 s) |
| `CONTACT_RATE_LIMIT_PER_HOUR` | Límite por hora de mensajes del formulario de contacto por IP (opcional; entero ≥ 1, defecto 5) |
| `CRON_SECRET` | Bearer que Vercel Cron usa para la purga diaria de analítica |
| `DATABASE_MIGRATION_URL` | Conexión privilegiada exclusiva para migraciones DDL |
| `DATABASE_SSL_CA` | Certificado CA PEM para verificar TLS de Supabase (público, solo servidor) |
| `DATABASE_URL` | URL privada PostgreSQL de Supabase (solo servidor Node.js) |
| `GOOGLE_SITE_VERIFICATION` | Token de verificación de Google Search Console (opcional; solo web; emite la meta google-site-verification) |
| `LLM_API_KEY` | Clave del proveedor OpenAI-compatible para el asistente IA (opcional; sin ella el asistente usa recuperación local) |
| `LLM_BASE_URL` | Base URL OpenAI-compatible (opcional; por defecto el endpoint OpenAI-compatible de Gemini; admite OpenAI/Groq) |
| `LLM_EMBEDDING_MODEL` | Modelo de embeddings para el RAG del asistente (opcional; por defecto gemini-embedding-001) |
| `LLM_MODEL` | Modelo para el asistente IA (opcional; por defecto gemini-3.5-flash) |
| `MP_ACCESS_TOKEN` | Token de acceso de Mercado Pago para Checkout Pro (opcional; sin él la compra en línea queda desactivada) |
| `MP_API_BASE` | Base URL de la API de Mercado Pago (opcional; por defecto https://api.mercadopago.com; útil en pruebas) |
| `MP_SANDBOX` | Redirige el checkout de Mercado Pago a sandbox_init_point con 1 o true (opcional; solo credenciales de prueba, vacío en producción) |
| `MP_WEBHOOK_SECRET` | Clave secreta del webhook de Mercado Pago (opcional; sin ella el webhook responde 503 y las compras quedan pendientes) |
| `NEXT_PUBLIC_PUBLIC_SITE_URL` | URL pública para enlace desde el panel |
| `NEXT_PUBLIC_SENTRY_DSN` | DSN público de Sentry (opcional). Sin él el SDK no se inicializa y el build no sube sourcemaps |
| `NEXT_PUBLIC_SITE_URL` | URL del frontend público (sitemap, SEO, canonical) |
| `RATE_LIMIT_SECRET` | Clave HMAC para rate-limit público; nunca publicar |
| `SENTRY_AUTH_TOKEN` | Token sólo-build para subir sourcemaps (opcional; con SENTRY_ORG y SENTRY_PROJECT) |
| `SENTRY_ORG` | Slug de la organización Sentry (opcional; activa subida de sourcemaps junto a las otras dos) |
| `SENTRY_PROJECT` | Slug del proyecto Sentry (opcional; como SENTRY_ORG) |
| `UPSTASH_REDIS_REST_TOKEN` | Token REST de Upstash Redis (opcional; par de UPSTASH_REDIS_REST_URL) |
| `UPSTASH_REDIS_REST_URL` | Base REST de Upstash Redis para rate-limit externo (opcional; sin ella se usa Postgres) |
| `WEB_ORIGIN` | URL pública del sitio que el panel avisa al invalidar caché (opcional; solo admin) |
<!-- END:docs-sync:env -->

## Convenciones de código

- UI 100 % en **español** (es-CL), tono profesional.
- Comentarios de código en español.
- Biome: comillas dobles, punto y coma, 100 columnas → `pnpm lint:fix`
- La capa de datos (`src/lib/data.ts`) es **async en todo el contrato**; primero `const db = await getDb()`, luego las consultas.
- Nada de `Math.random()`/`Date.now()` en el primer render de componentes cliente: rompe la hidratación SSR (referencia: `src/components/lab/live-dashboard.tsx`).

## Documentación viva

- `AGENTS.md`, `README.md`, `DEPLOY.md` y `.env.example` son parte del contrato del repo: no deben quedar obsoletos.
- Los bloques entre `<!-- BEGIN:docs-sync:* -->` y `<!-- END:docs-sync:* -->` son **generados**: se regeneran con `pnpm docs:sync` (el hook pre-commit lo hace solo). No editarlos a mano.
- Si tu cambio toca comandos, variables de entorno, rutas, estructura o tooling: sigue la skill `.agents/skills/docs-sync/SKILL.md` y revisa la prosa de los 4 documentos.
- Definición de terminado: `pnpm docs:check` en verde (el hook lo corre localmente; CI lo exige al merge). `git commit --no-verify` no es una salida.

## Pruebas E2E (`tests/e2e/`)

- Servidor propio en el puerto **3100** con BD aislada. `globalSetup` pre-compila rutas — no quitarlo (evita carreras de Turbopack).
- **2 workers** máximo: más workers hacen inestable `next dev` (compilación on-demand a mitad de test).
- Entornos sin acceso al CDN de Playwright (sandboxes): definir `PLAYWRIGHT_CHROMIUM_EXECUTABLE` con la ruta de un binario Chromium compatible (misma versión mayor) — el config lo inyecta como `executablePath`.
- Tras `page.goto` en dev, esperar hidratación antes de interactuar: helper `appReady()` (`networkidle`).
- Para ejercer la validación Zod del **servidor**, saltar la nativa del navegador: helper `submitBypassingNativeValidation()`.
- Cambios en el panel y la web: son dos despliegues independientes; las rutas públicas editables son dinámicas (`revalidate = 0`) para evitar caché obsoleta. No asumir que `revalidatePath` en admin invalida la web.

## Harness multiagente

- **`AGENTS.md` es la fuente de verdad** para cualquier agente (Codex, Claude Code, Antigravity y OpenCode leen este archivo). No crear adaptadores; si hiciera falta uno, debe delegar (`@AGENTS.md`) — `pnpm run check:agents` lo verifica en CI.
- Contrato de ingeniería, flujo multiagente y reglas de contexto completos: **[docs/agentes.md](./docs/agentes.md)**.
- **Una sesión por worktree**: si otra sesión trabaja en el repo, usar `git worktree` con rama propia; nunca dos escritores en el mismo árbol.
- Transferencias entre modelos/sesiones: skill `task-handoff` (`.agents/skills/task-handoff/SKILL.md`).
- Finales de línea: **LF** en todo el repo (`.gitattributes` + Biome). No cambiar esa política.

## Producción

- Guía de despliegue: **[DEPLOY.md](./DEPLOY.md)** (Vercel + Supabase PostgreSQL, web y admin separados).
- `AUTH_SECRET` es **obligatoria** en producción: `src/lib/auth.ts` lanza a propósito si falta. No suavizar ese guard.
- `NEXT_PUBLIC_SITE_URL` alimenta sitemap, robots, canonical, OG y JSON-LD (`src/lib/site.ts`). En local tiene default; en Vercel debe definirse.
- Imagen OG (`apps/web/src/app/opengraph-image.tsx`): satori **no soporta woff2** — Fraunces va embebida en base64 (`apps/web/src/app/og-font.ts`). Regla de satori: todo `<div>` con más de un hijo necesita `display` explícito.
- Headers de seguridad HTTP solo se activan en build de producción (`next.config.ts`) — no esperarlos en `next dev`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
