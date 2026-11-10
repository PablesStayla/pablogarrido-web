# 20 expertos enterprise — PEGM-web (noviembre 2026)

> **Fecha:** 2026-11-10
> **Autor:** agente (Arena.ai Agent Mode) — revisión de los 20 lentes sobre el árbol de trabajo
> **Baseline:** `9643a84` (`main`, merge PR #57) + cambios sin commit de esta sesión (ver §4)
> **Alcance:** todo el monorepo (`src/` compartido, `apps/web`, `apps/admin`, `drizzle/`, `scripts/`, `tests/`, `.github/`)
> **Etiquetas:** **[Hecho]** verificado en repo/comando · **[Propuesta]** recomendación · **[Límite]** no ejecutable en el sandbox
> **Aviso honesto:** "20 expertos" es un panel simulado: cada lente se ejecutó de verdad leyendo código y corriendo comandos; no son 20 humanos, ni sustituye una auditoría externa firmada.

## 1. Veredicto global

El proyecto está **por encima del estándar de un sitio personal** en seguridad (CSP con nonce, sesiones `__Host-` con revocación por epoch, scrypt, TOTP, auditoría con IP hasheada, RLS en 16 tablas, backups cifrados, acciones SHA-pinned) y en rigor documental (docs-sync fail-closed, README con validación honesta). Se encontraron **1 incoherencia de dato legal en la página de privacidad** (corregida), **1 activo muerto de 1.7 MB servido públicamente** (corregido) y varias recomendaciones sin aplicar que requieren decisión del dueño (licencia, endurecimiento de backup, audit como puerta).

| Severidad | # | Estado |
|---|---|---|
| Crítica | 0 | — |
| Alta | 0 | — |
| Media | 1 | Corregida |
| Baja | 2 | Corregidas |
| Recomendaciones | ~12 | Sin aplicar (requieren decisión/OK) |

## 2. Hallazgos corregidos en esta sesión

### F1 — [Media][Hecho→Fix] La página de privacidad mentía sobre la retención (180 días vs 90 reales)

- **Evidencia:** `src/lib/purge-analytics.ts` fija `ANALYTICS_RETENTION_DAYS = 90`; `apps/web/src/app/(site)/privacidad/page.tsx` decía "180 días" y `apps/admin/src/app/admin/(panel)/analitica/page.tsx` también. DEPLOY.md y docs/adr/0002 dicen 90. Una página de privacidad debe coincidir con el comportamiento real del borrado.
- **Fix:** ambas páginas interpolan ahora `ANALYTICS_RETENTION_DAYS` (fuente única). Verificado con `biome check`, `tsc --noEmit` en web y admin, `pnpm run build` (12/12 + 3/3 páginas) y `docs:check`.

### F2 — [Baja][Hecho→Fix] `pablo-garrido.png` (1.7 MB) servido públicamente sin una sola referencia

- **Evidencia:** `grep -rn "pablo-garrido.png"` (sin `sin-reflejo`) → cero referencias en código, CSS, docs operativos o llms.txt. El sitio usa `pablo-garrido-sin-reflejo.png`. Existen **dos espejos byte-idénticos** (`public/` y `apps/web/public/`) guardados por `scripts/check-monorepo.mjs` → `assertIdentical("public", "apps/web/public")` (corre en el job `guards` de CI).
- **Fix:** una copia única preservada en `docs/assets/pablo-garrido.png`; eliminada de ambos espejos; `check:split` verde; `diff -r public apps/web/public` → idénticos.

### F0 — [Alta, resuelta antes del informe] `vite@8.3.2` vulnerable

- **Evidencia:** `pnpm audit --prod` reportaba 1 high + 4 moderate + 1 low, todos `vite` (vía `vitest` y `@sentry/cloudflare`). Fix: root `devDependencies.vite ^8.3.7` (pnpm v11 ignora `pnpm.overrides`; la vía que funciona es el peer como devDep del root). **Resultado: `pnpm audit --prod` → 0 vulnerabilidades; `pnpm audit --prod --audit-level=high` ✓.** `pnpm-workspace.yaml` conserva `minimumReleaseAgeExclude` autogenerado (ver D5).

## 3. Los 20 lentes, con evidencia

| # | Lente | Veredicto | Evidencia clave |
|---|---|---|---|
| 1 | **AppSec (OWASP)** | ✅ Pasa | `src/lib/csp.ts`: sin `unsafe-inline` en script-src, nonce 128 bits, `frame-ancestors 'none'`, `object-src 'none'`; `next.config.ts`: nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy camera/mic/geo, COOP; HSTS vía Vercel |
| 2 | **AuthN/AuthZ panel** | ✅ Pasa | JWT HS256 (`src/lib/auth.ts`): cookie `__Host-pk_session` HttpOnly, Secure, SameSite=Lax, Path=/, 7 días; **epoch** de revocación verificado contra BD en cada acción/página (`src/lib/admin-session.ts`); scrypt+salt 16B+`timingSafeEqual` (`src/lib/password.ts`); TOTP RFC 6238 ±1 ventana (`src/lib/totp.ts`); rate limit login 5/15 min por IP+email; 5 alertas de auditoría en fallo; acciones del panel con `requireAdminSession()` ×25 |
| 3 | **SRE / Observabilidad** | ✅ Pasa | Logs JSON estructurados sin cabeceras/cuerpos; `instrumentation.ts` `onRequestError` con route/digest; Sentry opcional con `sendDefaultPii=false`, `dataCollection` apagada, `beforeSend` recorta URL/cookies/headers, tunnel `/monitoring` same-origin; `/api/health` 503 honesto |
| 4 | **DBA / Supabase** | ✅ Pasa | RLS en **16 tablas** (15 en `0000_supabase_postgres.sql` + `assistant_chunks` en `0002_assistant_rag_chunks.sql`); roles `pegm_web`/`pegm_admin` NOBYPASSRLS (`0001_runtime_roles.sql`); políticas por estado `published` para courses/lessons/templates; `anon/authenticated` con `REVOKE ALL`; índices: `analytics_*` (created_at, session, name), `rate_limits.window_start`, `audit_log.created`, único `(kind,locator,title)` (`0003`); pg_dump cifrado semanal (backup.yml) |
| 5 | **API / contratos** | ✅ Pasa | Assistant: mismo-origen (403), bots→204, HMAC rate-limit 15/min, cap 8 KB, zod `.strict()`, `mode` llm|retrieval; feedback: mismo perímetro + 30/min; contacto: honeypot + 5/h + zod; todos con `Cache-Control: no-store` |
| 6 | **Performance / CWV** | ✅ Pasa (1 fix) | `next/image` con `priority` + `sizes` para el retrato; fuentes self-hosted (@fontsource); sin librerías de gráficos; web-vitals lazy-loaded (`analytics-tracker.tsx:109`); vitals cap 10.000 mediciones; OG dinámica 1200×630 |
| 7 | **Accesibilidad** | ✅ Pasa [Límite] | `tests/e2e/a11y.spec.ts`: axe-core WCAG 2.0/2.1 A+AA sobre 5 rutas (falla en serious/critical); `prefers-reduced-motion` respetado (`globals.css`); `lang="es-CL"` en ambos root layouts; 40 `aria-label`; objetivos táctiles ≥44px en casos; CI ejecuta los E2E (en sandbox no — CDN Playwright bloqueada) |
| 8 | **SEO** | ✅ Pasa (nit) | `sitemap.ts` con `alternates.languages` en / y /en + lastModified dinámico; `robots.ts` disallow `/admin`; JSON-LD Person+WebSite; canonical por página; hreflang es-CL↔en simétrico; OG dinámica; `llms.txt` |
| 9 | **Privacidad / DPO** | ✅ Pasa (1 fix, F1) | Sin cookies ni identificadores persistentes; hash diario rotante en memoria; `sessionStorage` 30 min, por pestaña; GPC/DNT respetados (verificado en `analytics-tracker.tsx`); sin admins ni bots; retención 90 días con purga diaria (cron Vercel `17 6 * * *`); IP/UA nunca en claro (HMAC `rateLimitKey`); `/privacidad` veraz tras F1 |
| 10 | **Legal / cumplimiento** | 🟡 [Propuesta] | No existe `LICENSE` ni `SECURITY.md`; contenido editorial propio con disclaimers honestos ("no representa experiencia industrial"); CV público sin datos de referencias (README). **Requiere decisión del dueño — no se inventa una licencia.** Ver D1 |
| 11 | **DevOps / CI-CD** | ✅ Pasa (nit) | `.github/workflows/ci.yml`: 3 jobs (build/e2e/guards) con PG16 service, `--frozen-lockfile`, cache pnpm, coverage, axe E2E; backup.yml con AES-256-CBC+pbkdf2 (100k iters), plaintext borrado antes del artefacto (30d); concurrency cancela corridas obsoletas en PR; token `contents: read`; **todas las acciones SHA-pinned** (checkout, setup-node, pnpm/action-setup, upload-artifact, setup-k6-action) |
| 12 | **Dependencias / supply-chain** | ✅ Pasa (2 aceptadas) | `pnpm audit --prod` → **0** (tras F0); 2 moderate *dev-only* aceptadas: `esbuild≤0.24.2` (vía drizzle-kit → @esbuild-kit deprecado) y `minimatch` (vía madge) — no explotables; `pnpm audit --prod --audit-level=high` ✓ en CI (informativo); pnpm 11 `minimumReleaseAge: 1440` min por defecto (protección de cadena de suministro); dependabot semanal (npm + actions); `engines node>=22` vs CI Node 24 y `.nvmrc` 24 (consistente) |
| 13 | **QA / testing** | ✅ Pasa [Límite] | 350 tests (326 pass + 24 skipIf sin BD; 350/350 con PG embebido); coverage 52.34/55.40/58.67/51.48 con **umbral enforced 40/48/40/40** (solo sube); 16 specs E2E incl. a11y/assistant/auth/revocación; 7 tests Python (pipeline analítica); evals de agentes con harness propio (`evals/`); k6 nightly del asistente; E2E no ejecutables en sandbox (CDN) → corren en CI |
| 14 | **i18n** | ✅ Pasa | Diccionarios es/en **tipados** (`Dictionary` desde `es.ts`): claves verificadas por `tsc`; `/en` con `lang="en"` en el contenedor; `es-CL` en `<html>`; `openGraph.locale` es_CL / en_US; sitemap hreflang es-CL/en |
| 15 | **Arquitectura / mantenibilidad** | ✅ Pasa | Monorepo web/admin + capa `src/` compartida; `check-monorepo.mjs` guarda el aislamiento (API pública solo en web; cron admin permitido; espejos `public/`≡`apps/web/public/` idénticos; `drizzle/`≡copias web/admin); madge → **0 ciclos**; jscpd <1%; duplicación intencional triple de migraciones vigilada mecánicamente; 0 TODOs/FIXMEs en código |
| 16 | **Documentación** | ✅ Pasa | `docs/calidad-integral.md` (estándar de aprobación), ADRs 0001/0002, `DEPLOY.md`, `README` con validación honesta ("Validación local del 28-oct"; no atribuye a CI remoto lo no ejecutado), `docs-sync` fail-closed en lefthook + CI (`docs:check` ✓); AGENTS.md verificado |
| 17 | **Costes / capacidad** | ✅ Pasa | Rate limiting persistente compartido (serverless-safe) + purga perezosa de `rate_limits`; purga diaria analytics 90d; auditoría 365d; vitals cap 10k; sesiones efímeras 30min; imágenes optimizadas por next/image; sin servicios de pago activos (Sentry opcional, LLM opcional con fallback local); Vercel Hobby/Pro + Supabase según DEPLOY |
| 18 | **Email / notificaciones** | ✅ Pasa | **No hay superficie SMTP**: el contacto se guarda en `messages` (panel `/admin/mensajes`); CTAs `mailto:`; sin credenciales de correo en repo ni en `.env.example`; sin dependencias de envío de email |
| 19 | **Brand / diseño / contenido** | ✅ Pasa | Identidad consistente (Fraunces/Inter, papel+cobre, modo claro/oscuro sin flash); disclaimers de datos "ilustraciones conceptuales; alcance desde el CV"; páginas ES completas + portada EN propia; CV descargable sin datos de referencias; OG y manifiestos alineados |
| 20 | **Secretos / config** | ✅ Pasa | `.gitignore` cubre `.env*` (+`!.env.example`), `*.tsbuildinfo` (verificado: ninguno trackeado); escaneo de patrones (`AKIA…`, `ghp_…`, `sk-…`, private keys, `xox*`) → **cero**; `.env.example` solo placeholders; `AUTH_SECRET` **fail-fast** en producción si falta (`src/lib/auth.ts`); `RATE_LIMIT_SECRET` fail-fast; `CRON_SECRET` comparado en tiempo constante; backups cifrados con secretos de repo |

## 4. Cambios sin commit de esta sesión (además de lo ya reportado)

- `apps/web/src/app/(site)/privacidad/page.tsx` — F1
- `apps/admin/src/app/admin/(panel)/analitica/page.tsx` — F1
- `apps/web/public/pablo-garrido.png` → `docs/assets/pablo-garrido.png` (rename, F2) y `public/pablo-garrido.png` eliminado (espejo) — **1.7 MB menos de deploy público**
- `drizzle/0003_*.sql` ×3 + journals/snapshots ×3, 5 test files (`skipIf`), `package.json`/`pnpm-lock.yaml`/`pnpm-workspace.yaml` (vite 8.3.7) — de rondas previas
- Verificación: `biome` 199 archivos ✓ · `tsc` web ✓ · `tsc` admin ✓ · `docs:check` ✓ · `check:split` ✓ · `pnpm test` 326 ✓ (+24 skip) · `pnpm run build` web+admin ✓ (12/12 y 3/3) · `pnpm audit --prod` **0 vulnerabilidades** ✓

## 5. Recomendaciones (no aplicadas — requieren OK del dueño)

- **D1 (Media):** Añadir `LICENSE` (decisión legal: p. ej. *All Rights Reserved* para el contenido y MIT/propias para el código, o nada si debe permanecer cerrado) y `SECURITY.md` con canal de reporte. No se aplicó porque elegir licencia es una decisión del autor.
- **D2 (Baja):** Backup: `openssl enc -aes-256-cbc` no autentica (sin MAC). Mejor: `age`/`gpg` simétrico, u openssl + HMAC, o artefacto en bucket privado. Aceptable hoy con passphrase fuerte.
- **D3 (Baja):** `pnpm audit --prod --audit-level=high` en CI es **informativo** (`continue-on-error: true`). Con audit = 0 hoy, quitar el flag lo convertiría en puerta dura. Decisión de política, no técnica.
- **D4 (Baja):** Añadir `x-default` a `alternates.languages` (home y /en).
- **D5 (Info):** `minimumReleaseAgeExclude` en `pnpm-workspace.yaml` fue auto-generado por pnpm (vite/rolldown < 1 día). **No borrarlo a mano** con las versiones actuales; pnpm 11 impone `minimumReleaseAge: 1440` min por defecto [1].
- **D6 (Info):** Root `public/` duplica `apps/web/public/` byte a byte (guarda `check:split`): cada asset pesa doble en el repo; mantener el espejo pero ser consciente al añadirbinarios grandes.
- **D7 (Info):** `/en` hereda `<html lang="es-CL">`; mitigado con `lang="en"` en el contenedor (patrón estándar con un único root layout).
- **D8 (Info):** Coverage excluye `src/components/**`; cobertura real de UI solo vía E2E.
- **D9 (Info):** Rate-limit **fail-open** (contacto/asistente) documentado: si la BD cae se permite con log; postura aceptada para sitio personal (el login además falla cerrado por su propia ruta).
- **D10 (Info):** JSON-LD `image` apunta al PNG de 1.7 MB (válido <5 MB); mejorable apuntando a la OG dinámica 1200×630.
- **D11 (Info):** Auditoría `audit_log` 365 días, IPs HMAC, diffs ≤4000 chars — sólido; revisar periódicamente.
- **D12 (Media, vigilar):** 2 advisories *moderate* dev-only (esbuild vía drizzle-kit deprecado; minimatch vía madge). Romperían tooling si se fuerza override. Reevaluar al actualizar drizzle-kit/madge.

## 6. Límites honestos

- E2E Playwright y `pnpm evals:run` **no ejecutables en sandbox** (CDN de navegadores fuera del egress); los corre CI sobre PG real.
- Lighthouse/CWV en producción no medidos aquí (README lo declara honestamente).
- Panel simulado: sin revisión humana externa ni pentest.
- Cambios **sin commit/push**: quedan para revisión; nada se publica sin OK + CI verde.

## Fuentes

1. pnpm 11.0 — "Supply-chain protection on by default. minimumReleaseAge defaults to 1440 (1 day)… pnpm audit --fix adds the minimum patched version to minimumReleaseAgeExclude" — https://pnpm.io/blog/releases/11.0
2. Minimum Release Age cross-manager reference (pnpm default 1440 min, ignora .npmrc en v11) — https://www.devanshuverma.in/blog/minimum-release-age-package-managers-complete-guide

[1] Ver §3 lente 12 y §5 D5.

---

## Addendum — decisiones del autor y cierre de recomendaciones (2026-11-10)

Tras la revisión del informe, el autor autorizó aplicar sus recomendaciones:

- **D1 (LICENSE)** → **Sin LICENSE**: el repo es privado; todos los derechos
  reservados implícitamente. `SECURITY.md` sí se añadió (canales y alcance).
- **D2 (backup sin autenticar)** → **Implementado Encrypt-then-MAC** con openssl
  (misma herramienta/secreto, sin `gpg` en runner y probado en local): el backup
  firma el ciphertext con HMAC-SHA256 (`.dump.enc.sha256`); `DEPLOY.md` exige
  verificar el MAC **antes** de descifrar; `BACKUP_MAC_KEY` opcional como clave
  separada. Verificado en local: roundtrip encrypt→MAC→verify→decrypt OK y
  **manipulación de 1 byte → MAC no coincide** (restauración abortada).
- **D3 (audit informativa)** → **Puerta dura**: `continue-on-error` eliminado en
  `ci.yml` (jobs build y guards); `README`/`DEPLOY.md` actualizados ("auditoría
  de producción como puerta, nivel alto").
- **D4 (x-default hreflang)** → aplicado (portada, `/en`, `sitemap.ts`).
- **D10 (JSON-LD image 1.7 MB)** → `schema.org/Person.image` apunta ahora a
  `pablo-garrido-800.jpg` (800×800, JPEG progresivo, **54 KB**, derivado del
  retrato original con `convert`). Los espejos `public/` ≡ `apps/web/public/`
  se mantienen idénticos. No se usó la OG dinámica para no perder el Person schema.
- **D12 (2 moderate dev-only)** → **aceptadas y documentadas**: forzar overrides
  rompería drizzle-kit/madge; la puerta `--audit-level=high` cubre lo explotable.
- **D5, D6, D7, D8, D9, D11** → informativas/aceptadas, sin cambios.
