# Informe — Inspección del codebase: un candado ciego, 1.735 líneas sin tests y nueve hallazgos menores

**Fecha:** 2026-11-17 · **Rama:** `arena/0e4cbc11-pablogarrido-web` (base `999a2d0`) ·
**Alcance:** todo el código versionado (`src/`, `apps/web`, `apps/admin`, `scripts/`,
`analytics/`, `.github/workflows`), dependencias, tests, cobertura, build y guards ·
**Estado al cierre:** batería completa en verde; un defecto corregido en esta misma
rama (`.madgerc`); el resto de hallazgos requiere decisión del dueño.

## Resumen

Se pidió una inspección a fondo porque «hay muchos errores, bugs, warnings». El
resultado no confirma esa percepción en el código de producto: **no hay errores de
compilación, ni avisos de lint, ni supresiones de tipos, ni `any` explícito, ni
TODO/FIXME, ni dependencias circulares, ni artefactos de build versionados**. Los
377 tests unitarios pasan y el build de las dos aplicaciones termina sin avisos.

Lo que sí apareció es de otra naturaleza: **un candado de CI que no custodiaba
nada** y **una concentración de riesgo en la capa de acciones de servidor**, que
hoy solo cubren los tests E2E —precisamente los que no pueden ejecutarse mientras
el presupuesto de GitHub Actions esté agotado.

| # | Hallazgo | Severidad | Estado |
| --- | --- | --- | --- |
| 1 | `madge:circular` solo veía 58 de 358 aristas del grafo (84 % invisible) | Alta | **Corregido aquí** (`.madgerc`) |
| 2 | 1.735 líneas de lógica de servidor sin ningún test unitario | Alta | Pendiente de decisión |
| 3 | Colchón de cobertura de solo 2,86 pp en branches sobre el suelo | Media | Pendiente |
| 4 | `/api/revalidate` lee el cuerpo fuera de `try/catch` → 500 en vez de 400 | Media | Pendiente |
| 5 | `treosh/lighthouse-ci-action@v12` sin pinzar por SHA (único `uses:` del repo) | Media | Pendiente |
| 6 | 2 avisos `moderate` de `pnpm audit`, transitivos y solo de desarrollo | Baja | Informativo |
| 7 | Dependencias desactualizadas y divergencia `pnpm-lock` ↔ `bun.lock` | Baja | Parcial (ver PR #81) |
| 8 | Vitest levanta 46 workers: ~5,6 s regalados con `isolate: false` | Baja (DX) | Pendiente |
| 9 | `legacy/` (27 archivos) sin referencias desde el código | Baja | Informativo |

## Qué se ejecutó y qué dio

Todo sobre el árbol de trabajo, sin PostgreSQL ni Chromium disponibles en el
entorno de inspección:

| Comprobación | Comando | Resultado |
| --- | --- | --- |
| Tipos (web) | `pnpm --filter @pegm/web type-check` | ✅ sin errores |
| Tipos (admin) | `pnpm --filter @pegm/admin type-check` | ✅ sin errores |
| Lint/formato | `pnpm exec biome check src apps scripts tests` | ✅ 230 archivos, 0 diagnósticos (nivel `warn`) |
| Unitarios | `pnpm test` | ✅ 40 suites / 377 tests · 6 suites / 31 tests omitidos (exigen BD) |
| Cobertura | `pnpm test:coverage` | ✅ 47,04 / 50,86 / 47,60 / 46,34 (suelo 40/48/40/40) |
| Build | `AUTH_SECRET=… NEXT_PUBLIC_SITE_URL=… pnpm build` | ✅ `BUILD_EXIT=0`, sin avisos |
| Circulares | `pnpm madge:circular` | ✅ 183 módulos, 358 aristas, 0 circulares |
| Duplicación | `pnpm dup` | ✅ 0 clones con el umbral del repo (30 líneas / 100 tokens) |
| Aislamiento monorepo | `pnpm check:split` | ✅ web y admin aislados; `public/` sincronizado |
| Multiagente | `pnpm check:agents` | ✅ configuración consistente |
| Scripts | `pnpm check:scripts` | ✅ 35 módulos con sintaxis válida, 4 importables |
| Secretos | `pnpm check:secrets` | ✅ 564 archivos versionados, 0 hallazgos |
| Documentación viva | `pnpm docs:check` | ✅ en orden |
| Analítica (Python) | `python3 analytics/industrial/pipeline.py --check` + `unittest` | ✅ 62 registros reproducibles, 7 tests OK |

## Hallazgo 1 — el candado de importaciones circulares no custodiaba nada (corregido)

`pnpm madge:circular` es uno de los pasos del job `build` en CI
(`.github/workflows/ci.yml:61-62`). Al ejecutarlo con `--warning` durante la
inspección apareció esto:

```text
Processed 182 files (1.9s) (81 warnings)
✔ No circular dependency found!
```

81 de 182 módulos se descartaban. La causa: madge 8 resuelve los alias de
TypeScript así (`node_modules/madge/lib/api.js:50-53`):

```js
const ts = require('typescript');
const tsParsedConfig = ts.readJsonConfigFile(this.config.tsConfig, ts.sys.readFile);
```

Y este repo usa **TypeScript 7.0.2, que ya no exporta `ts.sys`** (verificado:
`ts.sys === undefined`, `ts.createProgram === undefined`). Las dos salidas
estaban cerradas:

- `madge --ts-config tsconfig.json` → `TypeError: Cannot read properties of undefined (reading 'readFile')`.
- sin `--ts-config` → madge no entiende `@/*`, descarta esas rutas y **el grafo queda incompleto**.

Medido con la API de madge sobre los mismos tres árboles:

| Configuración | Módulos | Aristas resueltas | Circulares |
| --- | --- | --- | --- |
| Sin alias (como estaba en CI) | 182 | **58** | 0 |
| Con `paths` (`@/*` → `src/*`) | 183 | **358** | 0 |

Es decir: el paso verde de CI solo analizaba el **16 % de las relaciones reales
entre módulos**. No había circulares —el resultado sigue siendo correcto hoy—,
pero el candado era decorativo: una circular nueva entre módulos conectados por
`@/*` habría pasado en verde.

**Corrección aplicada:** `.madgerc` en la raíz con `tsConfig` como objeto ya
parseado, que madge acepta sin tocar `ts.sys`. Es válido para las tres raíces
porque los tres `tsconfig.json` (raíz, `apps/web`, `apps/admin`) mapean `@/*` al
mismo `src/` de la raíz —comprobado antes de fijarlo. Tras el cambio: 183
módulos, 358 aristas, 1 archivo omitido (`tailwindcss`, importado desde CSS,
fuera del alcance de madge) y 0 circulares. Sin cambios en `package.json`, en el
workflow ni en la documentación viva.

## Hallazgo 2 — 1.735 líneas de lógica de servidor sin ningún test unitario

La cobertura al detalle muestra módulos completos en 0 % **sin ningún archivo de
test que los importe** (verificado con `grep -rl` sobre los 46 archivos de test):

| Módulo | Líneas | Tests unitarios | Cubierto por |
| --- | --- | --- | --- |
| `src/lib/actions/content.ts` | 517 | 0 | solo E2E |
| `src/lib/actions/courses.ts` | 234 | 0 | solo E2E |
| `src/lib/actions/auth.ts` | 181 | 0 | solo E2E |
| `src/lib/actions/suggestions.ts` | 171 | 0 | solo E2E |
| `src/lib/actions/messages.ts` | 58 | 0 | solo E2E |
| `src/lib/actions/contact.ts` | 51 | 0 | solo E2E |
| `src/lib/analytics/report.ts` | 332 | 0 | nada |
| `src/lib/revalidate-web.ts` | 56 | 0 | nada |
| `src/lib/form-helpers.ts` | 41 | 0 | nada |
| `src/lib/audit.ts` | 49 | 0 | nada |
| `src/lib/assistant/knowledge.ts` | 45 | 0 | nada |
| **Total** | **1.735** | **0** | |

No es un descuido menor: `lib/actions/*` es **toda la capa de mutación del panel**
—alta de usuario y TOTP, crear/editar/borrar contenido y cursos, marcar y eliminar
mensajes, aceptar sugerencias— y su única red son los 15 `*.spec.ts` de Playwright
en `tests/e2e/`, que **no se están ejecutando** (job `e2e` en `FAILURE` por
presupuesto de Actions; y en este entorno tampoco: sin Chromium ni PostgreSQL).
Mientras eso siga así, un cambio en `content.ts` puede fusionarse sin que ninguna
prueba lo toque.

Los otros módulos en 0 % de la tabla de cobertura **no** son un hueco real:
`data.ts`, `seed.ts`, `schema.ts`, `ai-suggestions.ts`, `purge-analytics.ts` y
`rate-limit.ts` sí tienen suites, pero exigen `TEST_DATABASE_URL` y aquí se
omitieron (31 tests). En CI, con el servicio PostgreSQL, corren y suben la
cobertura.

El repo ya tiene el andamiaje para cerrar este hueco: `src/lib/test-db.ts`
(83 líneas) y el patrón de las suites `*.db.test.ts`.

## Hallazgo 3 — colchón de cobertura estrecho en branches

El suelo está fijado en `vitest.config.ts` y, por contrato, solo puede subir:

| Métrica | Suelo | Medido aquí (sin BD) | Colchón |
| --- | --- | --- | --- |
| Statements | 40 | 47,04 | 7,04 pp |
| **Branches** | **48** | **50,86** | **2,86 pp** |
| Functions | 40 | 47,60 | 7,60 pp |
| Lines | 40 | 46,34 | 6,34 pp |

En CI la cifra es mayor porque corren las seis suites de base de datos, así que el
margen real no es de 2,86 pp; pero la medición local es el peor caso y branches es
la métrica más apretada. Combinado con el hallazgo 2, el riesgo es concreto: un
módulo nuevo de ~300 líneas sin tests puede hacer caer `branches` por debajo de 48
y poner el job `build` en rojo sin que nadie haya tocado nada existente. La
secuencia sensata es cubrir `lib/actions/*` primero y subir el ratchet después, no
al revés.

## Hallazgo 4 — `/api/revalidate` responde 500 donde debería responder 400

`apps/web/src/app/api/revalidate/route.ts` es la única ruta que valida un HMAC y
lee el cuerpo crudo **fuera** de un `try/catch`:

```ts
const raw = await request.text();          // ← si esto rechaza, 500 sin estructura
const signature = request.headers.get("x-revalidate-signature") ?? "";
if (!verifyRevalidateSignature(secret, raw, signature)) return json(401, …);
```

El resto de la ruta está bien defendido (503 si falta el secreto, 401 si la firma
no casa en tiempo constante, 400 si el payload no parsea, `no-store` en todas las
respuestas). Falta solo envolver la lectura del cuerpo para que un request
truncado devuelva `400 {"error":"invalid_payload"}` en lugar de un 500 sin cuerpo
JSON. Es un cambio de tres líneas y tiene test fácil en `src/lib/revalidate-core.ts`
(que ya está al 100 %).

## Hallazgo 5 — una acción de terceros sin pinzar

El repo fija todas sus acciones por SHA de 40 caracteres con la versión en
comentario (`actions/checkout@3d3c42e…  # v7.0.1`, etc.). Hay una excepción:

```yaml
# .github/workflows/lighthouse.yml:22
- uses: treosh/lighthouse-ci-action@v12
```

Etiqueta mutable en un workflow con permisos de escritura sobre el repo. Es el
único `uses:` de los cinco workflows (`backup`, `ci`, `lighthouse`,
`load-assistant`, `uptime`) que no lleva SHA de 40 caracteres; basta con alinearlo.

## Hallazgos 6-9 — menores e informativos

6. **`pnpm audit` completo: 2 avisos `moderate`, ambos transitivos y solo de
   desarrollo**, por lo que no tocan la puerta dura de CI
   (`pnpm audit --prod --audit-level=high`): `esbuild` (GHSA-67mh-4wv8-2f99) vía
   `drizzle-kit > @esbuild-kit/esm-loader`, y `minimatch` (GHSA-g3hv-75wg-m249,
   `>=7.0.0 <11.0.1`) vía `madge > dependency-tree > precinct >
   detective-typescript`. Se resuelven cuando `drizzle-kit` y `madge` publiquen
   versiones con las dependencias actualizadas; no hay acción propia posible hoy.
7. **Dependencias desactualizadas:** `@biomejs/biome` 2.6.7 → 2.6.8 y
   `@playwright/test` 1.65.0 → 1.65.1, frenadas por el `minimumReleaseAge: 1440`
   de pnpm 11 (política deliberada). Sigue abierta además la divergencia
   `pnpm-lock.yaml` ↔ `bun.lock` documentada en la PR #81 (Bun fija biome 2.6.8 y
   sentry 11.13.0; pnpm fija 2.6.7 y 11.12.0).
8. **DX — Vitest levanta 46 workers**, uno por archivo (~124 ms cada uno), y el
   propio Vitest lo avisa al terminar: `at least ~5.57s faster with isolate: false`.
   La suite tarda 15,8 s; con workers reutilizados bajaría a ~10 s en local y en
   cada corrida de CI. Las suites son independientes (cada una monta su propio
   estado), pero conviene probarlo antes de fijarlo.
9. **`legacy/` (27 archivos, migraciones SQLite y snapshots de Drizzle)** no tiene
   ninguna referencia desde el código: la única mención es un comentario en
   `src/lib/data.ts:14`. Ocupa poco y documenta la migración a PostgreSQL, pero es
   candidato a archivo o a borrado si se prefiere un árbol limpio.

## Falsos positivos verificados (para no volver a investigarlos)

Varias señales que en un barrido automático parecen defectos resultaron inocuas,
comprobadas una a una:

- **39 `@ts-ignore` y 46 `any`:** todos en `apps/admin/.next/types/validator.ts`,
  generado por el build, no versionado y cubierto por `.gitignore:45`. En los **208
  archivos TypeScript versionados** hay 0 supresiones (`@ts-ignore`,
  `@ts-expect-error`, `@ts-nocheck`) y 0 `any` explícito.
- **`fetch` sin timeout:** los seis `fetch` de servidor llevan
  `AbortSignal.timeout` (3 s rate-limit, 4 s revalidate, 12 s World Bank, 15 s LLM,
  20 s embeddings, 45 s sugerencias). Los del navegador son fire-and-forget de
  analítica con `void`, deliberados.
- **`Date.now()` / `Math.random()` en componentes cliente (riesgo de hidratación):**
  ambos casos están dentro de `useEffect`/intervalos, es decir, después de la
  hidratación. `src/components/lab/live-dashboard.tsx:31-44` además documenta el
  patrón determinista (onda senoidal) que sustituyó precisamente a un
  `Math.random()` en el primer render.
- **11 `biome-ignore`:** todos con justificación en español.
- **15 `console.*`:** en rutas cron, `layout.tsx`, `instrumentation.ts` y
  `error.tsx`, con logging estructurado en JSON; ninguno en componentes de UI.
- **`public/` de la raíz duplicado (2,3 MB):** no es peso muerto. Es el destino de
  `scripts/generate-public-cv.mjs` y `scripts/prepare-cartografia-minera.mjs`, y
  `scripts/check-monorepo.mjs:69` exige que sea idéntico a `apps/web/public`.
  Verificado con `diff -rq`: sin diferencias.
- **0 artefactos de build versionados** (`.next/`, `node_modules/`, `coverage/`,
  `test-results/`): ninguno en `git ls-files`.
- **0 TODO / FIXME / HACK / XXX** en todo el árbol versionado.
- **Duplicación:** con el umbral del repo (`--min-lines 30 --min-tokens 100`) hay 0
  clones. Bajando a 70 tokens aparecen 14 clones y 236 líneas (0,89 %), muy por
  debajo del 1 % pactado. Sin acción.
- **`parseInt` sin radix, `==` en vez de `===`, `innerHTML`:** nada. Los cuatro
  `dangerouslySetInnerHTML` son de contenido propio (markdown del curso renderizado
  por `src/lib/markdown.ts`, al 100 % de cobertura, script de tema y JSON-LD con
  `<` escapado a `\u003c`).

## Qué no se pudo inspeccionar en este entorno

Limitaciones reales, no omisiones:

- **E2E de Playwright (15 specs en `tests/e2e/`):** sin Chromium ni PostgreSQL en el
  entorno.
- **6 suites / 31 tests de integración con BD:** se omiten sin `TEST_DATABASE_URL`.
- **Lighthouse CI y el estado real de los jobs:** el presupuesto de GitHub Actions
  está agotado (`build`, `e2e` y `guards` en `FAILURE` sin llegar a arrancar; ver
  `docs/reports/2026-11-17-ci-caido-facturacion-actions.md`).
- **Node:** el entorno tiene v22.22.3 y `.nvmrc` pide 24. No produjo ningún fallo
  en las comprobaciones anteriores, pero el build de referencia debe hacerse con 24.

## Recomendaciones priorizadas

| # | Acción | Impacto | Esfuerzo |
| --- | --- | --- | --- |
| 1 | Restaurar el presupuesto de Actions y fusionar la PR #81 | Desbloquea CI, E2E y todos los demás candados | Externo (solo el dueño) |
| 2 | Tests unitarios para `lib/actions/*`, empezando por `auth.ts` y `content.ts` (698 líneas) con `src/lib/test-db.ts` | Cubre toda la capa de mutación del panel sin depender de E2E | Medio-alto |
| 3 | Envolver `request.text()` en `try/catch` en `/api/revalidate` | 400 en lugar de 500 ante un cuerpo ilegible | Bajo (3 líneas + 1 test) |
| 4 | Pinzar `treosh/lighthouse-ci-action` por SHA | Cierra la última etiqueta mutable de los workflows | Bajo |
| 5 | Probar `isolate: false` en `vitest.config.ts` | ~5,6 s menos por corrida, en local y en CI | Bajo |
| 6 | Cubrir `analytics/report.ts`, `revalidate-web.ts`, `form-helpers.ts`, `audit.ts`, `knowledge.ts` (523 líneas) | Sube el colchón de cobertura antes de mover el ratchet | Medio |
| 7 | Subir el ratchet de cobertura | Fija el avance conseguido | Bajo, **solo después de 2 y 6** |
| 8 | Decidir sobre `legacy/` (archivar o borrar) | Árbol más limpio | Bajo |

## Verificación tras el cambio

Batería completa repetida con `.madgerc` ya en el árbol: `madge:circular` 183
módulos / 358 aristas / 0 circulares · `biome check` 230 archivos / 0 diagnósticos
· `type-check` web y admin sin errores · `pnpm test` 40 suites / 377 tests
pasando · `dup` 0 clones · los cinco guards en verde (`check:split`,
`check:agents`, `check:scripts`, `check:secrets`, `docs:check`). El archivo nuevo
no altera `package.json`, los workflows ni la documentación viva.
