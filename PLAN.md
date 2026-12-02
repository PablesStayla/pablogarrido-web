# PLAN.md — Auditoría Integral y Elevación Enterprise de `pablogarrido-web`

> **Fecha de auditoría:** 2026-12-01 · **Base verificada:** `main` (`80d71f8`)
> **Objetivo:** Elevar el repositorio a estándar de ingeniería de gran empresa — **0 errores, 0 bugs, 0 warnings, 0 cegueras de tooling, trazabilidad total** — mediante un plan ejecutable por fases en **Claude Code (Sonnet)** apoyado en las **skills** del repositorio.

---

## 1. Diagnóstico Real (Evidencia verificada el 2026-12-01)

### Lo que YA está en nivel alto (no romper)
- `pnpm lint` (Biome 2.6.9): **0 errores** en 426 archivos.
- `pnpm type-check` (TypeScript 7.0.2 en `web` y `admin`): **0 errores**.
- `pnpm test` (Vitest 5.1.2): **994 tests pasando** (113 archivos OK; 10 archivos DB / 49 tests omitidos localmente sin `TEST_DATABASE_URL`).
- `pnpm docs:check`, `pnpm check:agents`, `pnpm check:scripts` (52 módulos), `pnpm check:split`, `pnpm check:secrets` (952 archivos): **todos en verde**.
- `pnpm audit --prod --audit-level=moderate`: **0 vulnerabilidades**.
- `pnpm dup` (jscpd): **0 clones (0,00 %)** en 45.367 líneas.
- `pnpm check:complexity`: **0 errores** (`scripts/complexity-baseline.json` en cero).
- CI (`.github/workflows/ci.yml`): acciones fijadas por SHA, branch protection en `main`, gitleaks en historial, cobertura diferencial ≥ 80 % en PRs, backup cifrado con restore automático verificado, Lighthouse producción en móvil ≥ 92 y A11y/BP/SEO = 100.

### Brechas, warnings y deuda REAL detectada hoy

| Área | Hallazgo exacto (evidencia) | Severidad |
|---|---|---|
| **Git / Ramas** | 1 rama funcional sin mergear: `fix/mejora-ia-sin-inventar` (`8ca63bd`, bloquea alucinaciones reales en Mejora IA: 5/10 propuestas en prod inventaban datos). 3 ramas locales ya mergeadas (`ci/umbral-cobertura`, `docs/estado-plan-enterprise`, `feat/search-console-verificacion`). 2 ramas remotas Dependabot obsoletas (`babel/parser-8.1.2`, `minor-and-patch-4a60176c0a`). 2 stashes zombis (`stash@{0}` nov-10, `stash@{1}` oct-16 con 467 archivos). | **P0** |
| **Workspace** | Restos locales huérfanos en `.claude/worktrees/perf-portada-a1fe0b/` (build `.next` fuera de `git worktree list`) y bitácoras locales antiguas en `.superpowers/sdd/2026-10-16-docs-sync/`. | **P1** |
| **Tooling ciego** | `pnpm madge:circular` emite **165 warnings** y **no analiza alias `@/`**. Al pasar `--ts-config tsconfig.json`, `madge@8.0.0` crashea contra `typescript@7.0.2` (`Cannot read properties of undefined (reading 'readFile')`). El candado de dependencias circulares es parcialmente ciego. | **P0** |
| **Warnings en tests** | (1) `DEP0190` DeprecationWarning en `scripts/ingest-assistant.test.mjs:24-28` (`spawnSync("pnpm", [...], { shell: process.platform === "win32" })`). (2) 5 warnings de Git `LF will be replaced by CRLF` en `scripts/check-new-coverage.test.mjs` al crear repos temporales en Windows sin `-c core.autocrlf=false`. | **P1** |
| **Complejidad (avisos)** | `pnpm check:complexity` reporta **91 avisos**: 6 archivos > 400 líneas (`src/lib/actions/content.ts` 573, `src/lib/assistant/answer.ts` 549, `src/components/chat/assistant-parts.tsx` 532, `src/lib/content.ts` 512, `apps/admin/src/app/admin/(panel)/analitica/page.tsx` 483, `src/components/chat/assistant-context.tsx` 467), funciones hasta 299 líneas (`AnalyticsPage`, `AnalyticsTracker` 210, `AssistantProvider` 205, `AdminEducationPage` 166, `ContactForm` 110) y funciones con 5 parámetros (`record`, `retrieveRagChunks`, `mapEntry`). | **P1** |
| **Skills / Claude Code** | Las 10 skills viven en `.agents/skills/`, pero `docs/agentes.md:20` advierte que no está verificado que Claude Code las descubra automáticamente (Claude Code busca `.claude/skills/` y `CLAUDE.md`). | **P0** |
| **Base de datos** | `drizzle/` tiene migraciones `0000`–`0009` en `_journal.json`, pero `drizzle/meta/` solo tiene snapshots hasta `0005_snapshot.json` (faltan `0006`–`0009`). | **P1** |
| **Observabilidad** | `apps/web` tiene Sentry + túnel `/monitoring`, pero `apps/admin` no tiene error tracking ni correlación uniforme por `requestId` en logs estructurados. | **P1** |
| **Cobertura real** | `vitest.config.mts` excluye `src/components/**` y omite `apps/web/src/**` y `apps/admin/src/**`. Los umbrales (`73/68/72/74`) solo miden `src/lib` y `src/db`. | **P1** |
| **Bots / IA** | Falta capa determinística previa al LLM en Mejora IA (meta ≤ 155, `alt`, enlaces rotos), faltan evals automáticos de groundedness del asistente RAG en CI, y hay 10 sugerencias pendientes en producción (5 con datos inventados). | **P1** |
| **Frontend / Perf / i18n** | Rutas públicas editables usan `export const revalidate = 0` en lugar de ISR + invalidación firmada (`POST /api/revalidate`). Inglés (`/en`) cubre solo la portada estática (`en.ts`), no `/cv`, `/proyectos/[slug]` ni `/cursos`. Falta auditoría manual WCAG 2.2 AA con lector de pantalla y teclado en el laboratorio interactivo. | **P2** |
| **Contenido / Embudo** | 0 mensajes de contacto desde 2026-11-07 y 100 % tráfico directo. `GOOGLE_SITE_VERIFICATION` recién añadido en código (#127), pendiente activar en Vercel prod, enviar sitemap a Search Console/Bing y optimizar CTAs de conversión. | **P2** |

---

## 2. Protocolo Operativo para Claude Sonnet + Skills

Antes de ejecutar cualquier fase en Claude Code con Sonnet:

1. **Fuente de verdad obligatoria:** Leer `AGENTS.md` y `docs/agentes.md`. Nunca editar bloques entre `<!-- BEGIN:docs-sync:* -->` y `<!-- END:docs-sync:* -->` a mano (usar `pnpm docs:sync`).
2. **Aislamiento de ramas:** Una rama y un PR por fase (o subfase). Prohibido pushear directo a `main` o usar `--no-verify`.
   ```bash
   git checkout main && git pull --ff-only
   git checkout -b <tipo>/<tema-corto>
   ```
3. **TDD y cobertura diferencial:** Todo cambio en lógica de negocio o scripts lleva test que falla primero y debe cumplir `pnpm check:new-coverage` (≥ 80 % en líneas y ramas nuevas).
4. **Enrutamiento obligatorio de skills** (leer el `SKILL.md` correspondiente antes de escribir código):

| Fase | Skills obligatorias a cargar antes de tocar código |
|---|---|
| **Fase 0** (Git/ramas) | `.agents/skills/feature-workflow/SKILL.md` |
| **Fase 1** (Zero warnings & tooling) | `.agents/skills/feature-workflow/SKILL.md` · `.agents/skills/vercel-composition-patterns/SKILL.md` |
| **Fase 2** (Harness & Skills Claude) | `.agents/skills/docs-sync/SKILL.md` · `.agents/skills/task-handoff/SKILL.md` |
| **Fase 3** (Backend, DB, Seguridad, Sentry) | `.agents/skills/supabase-postgres-best-practices/SKILL.md` · `.agents/skills/security-review/SKILL.md` · `.agents/skills/sentry-instrument/SKILL.md` |
| **Fase 4** (Tests, Cobertura, Evals) | `.agents/skills/feature-workflow/SKILL.md` · `.agents/skills/supabase-postgres-best-practices/SKILL.md` |
| **Fase 5** (Bots / IA / RAG) | `.agents/skills/security-review/SKILL.md` · `.agents/skills/admin-zone/SKILL.md` |
| **Fase 6** (Frontend, UI/UX, A11y, i18n) | `.agents/skills/modern-web-guidance/SKILL.md` · `.agents/skills/vercel-react-best-practices/SKILL.md` · `.agents/skills/vercel-composition-patterns/SKILL.md` |
| **Fase 7** (Contenido, SEO, Trazabilidad) | `.agents/skills/docs-sync/SKILL.md` · `.agents/skills/modern-web-guidance/SKILL.md` |

5. **Candado obligatorio al cerrar CADA PR:**
   ```bash
   pnpm lint && pnpm type-check && pnpm test && pnpm check:metrics && pnpm docs:check && pnpm check:agents && pnpm check:scripts && pnpm check:split && pnpm check:secrets
   ```
   Si el PR toca rutas, BD o render, ejecutar también:
   ```bash
   pnpm db:test:up
   TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/pegm_e2e pnpm test
   pnpm build
   pnpm test:e2e
   pnpm db:test:down
   ```

---

## 3. Plan Detallado por Fases

### Fase 0 — Higiene Git, Fusión de Ramas y Limpieza del Workspace (P0)
**Objetivo:** Unificar el trabajo pendiente en `main` y eliminar toda rama, stash o artefacto zombi.

1. **Mergear `fix/mejora-ia-sin-inventar` vía PR a `main`:**
   - Rebase o merge de `main` sobre `fix/mejora-ia-sin-inventar`.
   - Ejecutar gates locales (`pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm docs:check`).
   - Abrir PR, esperar CI verde (`build`, `e2e`, `guards`) y mergear.
2. **Eliminar ramas locales ya mergeadas:**
   ```bash
   git branch -d ci/umbral-cobertura docs/estado-plan-enterprise feat/search-console-verificacion
   # Tras mergear el PR anterior:
   git branch -d fix/mejora-ia-sin-inventar
   ```
3. **Cerrar/eliminar ramas remotas obsoletas de Dependabot:**
   - Verificar en GitHub que `origin/dependabot/npm_and_yarn/babel/parser-8.1.2` (superada por `8.1.3`) y `origin/dependabot/npm_and_yarn/minor-and-patch-4a60176c0a` (superada por PR #126) no tienen PR abierto vigente y podar con `git fetch --prune`.
4. **Auditar y limpiar los 2 stashes zombis:**
   - Revisar si `stash@{0}` (2026-11-10) o `stash@{1}` (2026-10-16) contienen algo no presente en `main`. Si todo está superado, eliminar con `git stash drop` tras confirmación explícita del dueño.
5. **Limpiar directorios locales huérfanos:**
   - Eliminar `.claude/worktrees/perf-portada-a1fe0b/` (build `.next` huérfano) y `.superpowers/sdd/2026-10-16-docs-sync/` si ya no se usan.
   - Asegurar que `.claude/worktrees/` esté en `.gitignore`.

**Puerta de salida:** `git branch -a` solo muestra `main` (y la rama activa); `git stash list` vacío; `fix/mejora-ia-sin-inventar` mergeado en `main`.

---

### Fase 1 — Cero Warnings y Cero Ceguera en Tooling (P0/P1)
**Objetivo:** Eliminar el 100 % de los warnings de consola, tests y métricas estáticas, y reparar la ceguera del detector de ciclos.

1. **Eliminar `DEP0190` en `scripts/ingest-assistant.test.mjs`:**
   - Reemplazar `spawnSync("pnpm", ["exec", "tsx", SCRIPT, ...args], { shell: process.platform === "win32" })` (líneas 24–28) por invocación directa sin `shell: true`:
     - Ejecutar `process.execPath` con el loader/CLI local de `tsx` (`node_modules/tsx/dist/cli.mjs`) pasando `[SCRIPT, ...args]`.
   - Verificar en Windows que `pnpm test scripts/ingest-assistant.test.mjs` pasa con **0 warnings en stderr**.
2. **Eliminar warnings de CRLF en `scripts/check-new-coverage.test.mjs`:**
   - En los `git init` / `git add` de repositorios temporales de prueba, pasar `-c core.autocrlf=false -c core.eol=lf`.
   - Verificar 0 líneas `warning: in the working copy of ... LF will be replaced by CRLF`.
3. **Reemplazar `madge --circular` (165 warnings y ciego a `@/`):**
   - **Problema:** `madge@8.0.0` omite 165 imports `@/` sin `--ts-config`, y crashea con `--ts-config` bajo `typescript@7.0.2`.
   - **Solución:** Implementar `scripts/check-circular.mjs` (o usar `dependency-cruiser` si es compatible con TS 7) usando `@babel/parser` (ya en `devDependencies`) + resolución real de `tsconfig.json` (`@/*` → `src/*` y rutas relativas `ts/tsx/mts/mjs`).
   - Añadir tests unitarios (`scripts/check-circular.test.mjs`) probando ciclos directos, ciclos vía `@/` y grafo limpio.
   - Actualizar `package.json` (`madge:circular` → `check:circular` o mantener alias + `pnpm docs:sync`) y eliminar `madge` si queda sin uso.
   - **Corregir cualquier ciclo oculto vía `@/` que aparezca al activar la resolución real.**
4. **Quemar los 91 avisos de `pnpm check:complexity` (en 3 PRs pequeños):**
   - **PR 1A — Archivos > 400 líneas (6 archivos):**
     - `src/lib/actions/content.ts` (573 líneas) → separar por dominio (`settings.ts`, `projects.ts`, `experience.ts`, `education.ts`, `skills.ts` + barrel `content.ts`).
     - `src/lib/assistant/answer.ts` (549 líneas) → extraer formateo de respuestas y selección de fuentes.
     - `src/lib/content.ts` (512 líneas) → separar datos semilla por sección (`seed-profile.ts`, `seed-projects.ts`, `seed-experience.ts`).
     - `src/components/chat/assistant-parts.tsx` (532 líneas) y `assistant-context.tsx` (467 líneas) → dividir en subcomponentes y hooks (`use-assistant-stream.ts`, `assistant-composer.tsx`, `assistant-message-list.tsx`).
     - `apps/admin/src/app/admin/(panel)/analitica/page.tsx` (483 líneas, `AnalyticsPage` 299 líneas) → extraer secciones de dashboard en `src/components/admin/analytics/`.
   - **PR 1B — Funciones > 50 líneas en `src/components/` y `apps/admin/`:**
     - Refactorizar `AnalyticsTracker` (210 líneas + callback 183), `AdminEducationPage` (166), `ContactForm` (110), `AdminSettingsPage` (103), `VisitsChart` (101), `ChileMiningMap` (99), `MassBalanceSankey` (99), `AdminShortcuts` (97), `LoginForm` (89), etc., en subcomponentes puros y helpers.
   - **PR 1C — Funciones con > 4 parámetros y candado estricto:**
     - Refactorizar a objeto de opciones: `record` (`src/components/analytics-tracker.tsx:234`), `retrieveRagChunks` (`src/lib/assistant/rag.ts:111`), `mapEntry` (`src/lib/data/trash.ts:17`).
     - Endurecer `scripts/check-complexity.mjs` con flag `--strict` (o umbral máximo de 0 avisos) en CI para impedir regresiones.

**Puerta de salida:** `pnpm check:metrics` = **0 errores, 0 avisos, 0 clones, 0 ciclos reales (con `@/` resuelto)**; `pnpm test` = **0 warnings en stderr/stdout**.

---

### Fase 2 — Harness Multiagente, Skills y Operación Óptima con Claude Sonnet (P0/P1)
**Objetivo:** Garantizar que Claude Code (Sonnet) descubra y aplique automáticamente las skills y reglas del repo sin duplicación ni deriva.

1. **Puente canónico para Claude Code sin violar `check:agents`:**
   - Crear `CLAUDE.md` en la raíz conteniendo exclusivamente `@AGENTS.md` + una línea apuntando a `PLAN.md` y `.agents/skills/` (cumple `scripts/agents-check.mjs:36`).
   - Verificar en Claude Code si descubre `.claude/skills/`. Si requiere `.claude/skills/`, crear un script idempotente o enlaces sincronizados verificados por `scripts/agents-check.mjs` para que `.agents/skills/` siga siendo la única fuente de verdad.
2. **Auditar y actualizar las 10 skills existentes:**
   - Revisar que `feature-workflow`, `admin-zone`, `security-review`, `docs-sync` y `task-handoff` reflejen los candados reales actuales (`check:new-coverage`, `check:metrics`, `db:test:up`, Postgres/Supabase, cero warnings).
3. **Añadir 1 skill operativa enfocada en calidad/evals (`quality-gate`):**
   - Documentar el protocolo de refactor sin regresiones, cobertura diferencial ≥ 80 % y ejecución de evals de IA.
4. **Actualizar `docs/agentes.md`:**
   - Documentar el comportamiento verificado de Claude Code con `.agents/skills/` / `.claude/skills/` y `CLAUDE.md`.

**Puerta de salida:** `pnpm check:agents` verde; Claude Sonnet en nueva sesión carga `AGENTS.md` y las skills sin prompts manuales largos.

---

### Fase 3 — Backend, Base de Datos, Seguridad y Observabilidad (P1)
**Objetivo:** Eliminar asimetrías entre `web` y `admin`, reconciliar metadatos de BD y garantizar trazabilidad de punta a punta.

1. **Reconciliar `drizzle/meta/` (snapshots `0006`–`0009`):**
   - Verificar `src/db/schema.ts` contra las migraciones SQL `0006_project_outcome.sql` a `0009_project_product_mvp_fields.sql` y generar/reconciliar los snapshots faltantes sin alterar los SQL ya aplicados en producción (respetando ADR-0004).
   - Confirmar que `src/lib/test-db.test.ts` sigue cubriendo el 100 % del diario.
2. **Pruebas RLS exhaustivas en CI (`pegm_e2e`):**
   - Asegurar tests de BD que validen explícitamente que los roles `anon` y `authenticated` no pueden leer ni escribir tablas privadas (`users`, `sessions`, `audit_logs`, `messages`, `ai_suggestions`, `purchases`, `payment_events`) y que solo pueden leer contenido publicado donde corresponda.
3. **Observabilidad en `apps/admin` + Logs estructurados con `requestId`:**
   - Añadir correlación `x-request-id` (generado en `proxy.ts` si no viene en cabecera) propagado a logs estructurados JSON (`src/lib/logger.ts`) en API routes, crons y server actions de `web` y `admin`.
   - Evaluar e instrumentar captura de errores server-side en `apps/admin` (Sentry DSN separado o proyecto dedicado con scrubbing estricto de PII y sin abrir CSP del cliente) manteniendo el aislamiento de despliegue web/admin.
4. **Cadena de suministro y seguridad:**
   - Añadir generación de **SBOM (CycloneDX)** como artefacto en CI en pushes a `main` / releases.
   - Ejecutar revisión completa con `.agents/skills/security-review/SKILL.md`: validar cabeceras CSP/HSTS/XFO en build de producción (`apps/web` y `apps/admin`), webhooks de Mercado Pago (firma + idempotencia + replay), rate-limit Upstash/Postgres y guard de `AUTH_SECRET`.

**Puerta de salida:** `drizzle/meta/` 100 % alineado con `0000`–`0009`; tests RLS verdes en `pegm_e2e`; `requestId` presente en logs y respuestas de error; SBOM generado en CI.

---

### Fase 4 — Testing, Cobertura Real y Velocidad de Suite (P1)
**Objetivo:** Que los números de cobertura representen el código real de producción, no solo una fracción de `src/lib`.

1. **Ampliar alcance de cobertura en `vitest.config.mts`:**
   - Incluir progresivamente `apps/web/src/app/api/**`, `apps/admin/src/app/api/**` y componentes críticos de negocio (`src/components/cart/**`, `src/components/contact-form.tsx`, `src/components/chat/**`) en `coverage.include`.
   - Subir el ratchet de `src/**` (de `73/68/72/74` hacia `≥ 80 %` en líneas y funciones) con tests reales de ramas de error y borde.
2. **Ejecutar siempre la suite completa con BD en desarrollo previo a PR:**
   - Verificar que los 10 archivos `.db.test.ts` (49 tests) pasen 100 % en local con `pnpm db:test:up` y en CI sin flakiness.
3. **Optimizar tiempo de `pnpm test`:**
   - Auditar los tests lentos que spawnean procesos (`scripts/check-scripts.test.mjs` 33,9 s, `scripts/ingest-assistant.test.mjs` 28,8 s, `scripts/check-new-coverage.test.mjs` 26,1 s) para reducir la duración local de ~42 s a < 20 s sin sacrificar aislamiento real.
4. **Cobertura E2E de flujos críticos:**
   - Verificar en `tests/e2e/` cobertura de: checkout/carrito completo (mock Mercado Pago), panel `/admin/sugerencias` (generar/aplicar/descartar), TOTP login, papelera y restauración, y aislamiento web/admin.

**Puerta de salida:** Cobertura medida incluye API routes y componentes críticos; 0 tests flakey; suite DB + E2E 100 % verde.

---

### Fase 5 — Bots e IA: Mejora IA + Asistente RAG sin Alucinaciones (P1)
**Objetivo:** Pasar de IA "protegida reactivamente" a pipeline auditable, determinístico y evaluado continuamente.

1. **Capa determinística previa al LLM en Mejora IA (`src/lib/assistant/suggest.ts`):**
   - Añadir auditoría determinística antes de llamar al LLM:
     - Meta descriptions > 155 caracteres o ausentes.
     - Imágenes sin `alt` o con `alt` genérico.
     - Títulos duplicados o fuera de rango SEO.
     - Enlaces internos rotos contra el mapa de rutas reales.
   - Estas propuestas se marcan `source: "deterministic"` (coste \$0, 0 % alucinación) y liberan cuota del LLM para mejoras editoriales reales.
2. **Saneamiento en producción (acción con el dueño):**
   - Descartar las 10 sugerencias pendientes actuales en `/admin/sugerencias` (5 tenían datos inventados) y ejecutar 1 ciclo limpio post-merge de `fix/mejora-ia-sin-inventar` registrando evidencia.
3. **Evals automáticos de Groundedness del Asistente RAG:**
   - Crear suite `evals/assistant-rag/` con 25+ preguntas reales (reclutador, cliente técnico, preguntas trampa fuera de dominio, preguntas pidiendo cifras inexistentes).
   - Medir automáticamente: tasa de citas válidas (≥ 90 %), tasa de rechazo honesto ante datos ausentes (100 %), 0 cifras inventadas (`unsupportedFacts === 0`).
   - Añadir workflow semanal informativo (`.github/workflows/evals-assistant.yml`, modo recuperación local sin coste API) con baseline versionada.

**Puerta de salida:** Reglas determinísticas operativas y testeadas; baseline de evals RAG versionada y ≥ 90 % groundedness; 0 sugerencias alucinadas en prod.

---

### Fase 6 — Frontend, Diseño, UI/UX, Rendimiento, Accesibilidad e i18n (P1/P2)
**Objetivo:** Experiencia visual y técnica impecable en móvil y escritorio, rápida, accesible y consistente en ambos idiomas.

1. **Migración controlada de `revalidate = 0` → ISR + Invalidación Firmada:**
   - Configurar `CACHE_REVALIDATE_SECRET` y `WEB_ORIGIN` entre `admin` y `web` (ya soportado por `/api/revalidate`).
   - Cambiar rutas públicas editables de `revalidate = 0` a `revalidate = 300` (con invalidación inmediata al guardar/publicar en admin), midiendo TTFB y verificando en E2E que publicar en admin invalida `web` al instante.
2. **Rendimiento y Frontend moderno (`modern-web-guidance` + `vercel-react-best-practices`):**
   - Auditar bundle JS inicial por ruta (presupuesto ≤ 180 KB gzipped), carga diferida (`next/dynamic`) de visualizaciones pesadas (`recharts`, `d3-geo`, `topojson-client`), `next/image` con `sizes` precisos y `fetchPriority="high"` en imagen LCP.
   - Mantener Lighthouse móvil ≥ 95 en Perf y 100 en A11y/BP/SEO en `/`, `/proyectos`, `/cursos` y añadir `/cv` y `/en` a `.github/workflows/lighthouse.yml`.
3. **Accesibilidad WCAG 2.2 AA real:**
   - Añadir equivalentes tabulares accesibles (`sr-only` o toggle "Ver tabla de datos") a todos los gráficos interactivos del laboratorio (`Pourbaix`, `FlotationKinetics`, `MassBalanceSankey`, `ChileMiningMap`, `ChileMiningIndicators`).
   - Verificar foco visible (`:focus-visible`), orden de tabulación, `aria-live` en formularios/asistente/carrito y cero traps de teclado en modales/command-palette.
   - Ejecutar y documentar checklist manual con lector de pantalla (NVDA en Windows / VoiceOver) en `/`, `/cv`, `/proyectos`, `/cursos`, `/en`.
4. **Decisión y cierre honesto de i18n (`/en`):**
   - **Opción A (Recomendada):** Crear `/en/cv` y `/en/projects` sincronizados con campos bilingües o diccionario tipado, selector de idioma consistente en header y `hreflang` completo en todas las rutas equivalentes.
   - **Opción B (Alcance acotado):** Mantener `/en` como resumen ejecutivo bilingüe con enlace explícito y honesto a las secciones en español, eliminando cualquier promesa rota de traducción parcial.

**Puerta de salida:** ISR + revalidación firmada verificada; Lighthouse ≥ 95 Perf / 100 A11y-BP-SEO en 5 rutas clave; checklist WCAG 2.2 AA manual cerrada; i18n sin promesas rotas.

---

### Fase 7 — Contenido, SEO, Trazabilidad y Conversión (P2)
**Objetivo:** Resolver el cuello de botella real del sitio (adquisición y conversión) y cerrar la trazabilidad documental.

1. **Indexación y SEO técnico:**
   - Cargar `GOOGLE_SITE_VERIFICATION` en Vercel Production (`web`), redeploy y verificar propiedad en Google Search Console + Bing Webmaster Tools.
   - Enviar `sitemap.xml`, validar Rich Results (JSON-LD `Person`, `Course`, `CreativeWork`) sin warnings y confirmar indexación de las 10 páginas clave.
   - Auditar `apps/web/src/app/llms.txt/route.ts` para asegurar que refleja proyectos, cursos y perfil vigentes.
2. **UX de conversión (Embudo Hero → Proyectos → CV → Contacto):**
   - Revisar `docs/portfolio-recruiter-ux.md` y el embudo real (0 mensajes desde 2026-11-07): auditar claridad del CTA principal en Hero, fricción del formulario de contacto y visibilidad de enlaces de contacto directo/LinkedIn en `/cv` y casos de estudio.
3. **FinOps y operación continua (con el dueño):**
   - Configurar alertas de facturación USD 1 en Vercel, Supabase y Google Cloud.
   - Ejecutar 1 rotación documentada de credenciales siguiendo `docs/runbooks/rotacion-claves.md`.
4. **Cierre de trazabilidad y documentación viva:**
   - Actualizar `docs/enterprise-elevation-plan.md` con evidencia fechada de cierre por cada área.
   - Ejecutar `pnpm docs:sync` y `pnpm docs:check`.

**Puerta de salida:** Search Console/Bing verificados, 0 warnings en Rich Results, alertas FinOps activas, `docs/enterprise-elevation-plan.md` y documentación viva 100 % sincronizados.

---

## 4. Puerta de Verificación Final ("Cero Errores, Cero Warnings")

El plan se considera **100 % completado** únicamente cuando TODOS estos comandos terminan en código `0` y sin warnings operativos:

```bash
pnpm lint
pnpm type-check
pnpm check:metrics        # 0 ciclos reales (con @/), 0 clones, 0 errores y 0 avisos de complejidad
pnpm docs:check
pnpm check:agents
pnpm check:scripts
pnpm check:split
pnpm check:secrets
pnpm audit --prod --audit-level=moderate
pnpm db:test:up
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/pegm_e2e pnpm test:coverage
pnpm check:new-coverage
pnpm build
pnpm test:e2e
pnpm db:test:down
```

---

## 5. Prompt Listo para Operar con Claude Sonnet (Copiar y Pegar por Fase)

```markdown
Lee AGENTS.md, docs/agentes.md y PLAN.md.
Vamos a ejecutar exclusivamente la **Fase <N>** de PLAN.md.

Reglas estrictas:
1. Antes de editar código, carga y aplica TODAS las skills indicadas para la Fase <N> en la tabla de la sección 2 de PLAN.md.
2. Crea una rama limpia desde `main` (`git checkout -b <tipo>/<tema>`). Nunca trabajes directo en `main`.
3. Sigue TDD: escribe primero el test que reproduce el problema o valida el nuevo comportamiento.
4. Mantén 0 warnings (sin DEP0190, sin CRLF warnings, sin avisos nuevos de complejidad, sin suppressions innecesarias).
5. Antes de terminar, ejecuta todos los gates de la sección 2 de PLAN.md (incluyendo `pnpm check:metrics` y `pnpm docs:check`) y pega el resumen verificado de resultados.
6. No hagas deploy ni ejecutes migraciones sobre Supabase producción. Si una tarea requiere acción manual del dueño (Vercel/Search Console/Facturación), indícala explícitamente al final.
```
