# Triaje — rama huérfana `pablogarrido-web2-main`

**Fecha:** 2026-11-17 · **Rama:** `pablogarrido-web2-main` (`5542d14`, 2026-11-17
08:33 UTC; `dd78b81` 03:09 UTC) · **Estado:** sin PR, historial no relacionado
con `main` · **Recomendación:** no borrar; integrar selectivamente por etapas.

## Qué es

Un snapshot paralelo del proyecto —coherente con una sesión de Google AI Studio
(exporta a `pablogarrido-web2`, usa npm workspaces y apunta a Cloud Run)—
empujado a este repositorio como **rama huérfana**: su historial son 2 commits
(`Initial commit` con un README de 11 líneas + un commit único con todo el
árbol), sin ancestro común con `main`.

Su base real de código es `main` en `550fc55` (2026-11-16): contiene
`scripts/dev.mjs`, `bun.lock`, el caso «Cartografía minera» y el RAG, pero **no**
lo aportado por la PR #67 ni por la #81. Verificado por comparación de árboles:
de sus 596 archivos, 502 son idénticos a `550fc55`, 54 están editados y 40 son
nuevos.

## Por qué no se puede fusionar como PR

- Sin ancestro común, GitHub haría una fusión con base vacía: **conflicto
  add/add en los 556 archivos compartidos**. La PR nacería no fusionable.
- Le faltan `pnpm-lock.yaml`, `pnpm-workspace.yaml` y `.nvmrc`: un checkout de
  esa rama no instala con el gestor que fija `AGENTS.md` (`pnpm@11.7.0`).
- Cambia el tooling a npm y debilita guards (detalle abajo), así que ni siquiera
  fusionada a mano sería aceptable tal cual.

La vía correcta es **importación selectiva** sobre `main`, archivo por archivo.

## Inventario cuantitativo

| Categoría | Cantidad | Detalle |
|---|---|---|
| Archivos nuevos | 40 | 25 de código (**4.171 líneas**) + 15 de tests (**1.213 líneas**) |
| Archivos editados respecto de su base | 54 | 47 sin solape con `main`, **7 con solape** |
| Archivos que perdió respecto de `main` | 3 | `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.nvmrc` |
| Solape real con `main` + PR #81 | 7 | `.env.example`, `AGENTS.md`, `DEPLOY.md`, `scripts/docs-sync.mjs`, `apps/admin/src/app/admin/(panel)/mensajes/page.tsx`, `src/lib/actions/contact.ts`, `src/lib/validation.ts` (los 7 los tocó la PR #67) |

Los 40 archivos nuevos forman un **cluster autocontenido**: sus imports `@/…`
que no existen en `main` son exactamente ellos mismos. El único punto de contacto
con código existente es `@/lib/data` (1 import) más el cableado desde páginas y
componentes que la rama también editó.

## Qué vale la pena conservar

Dependencias nuevas reales: `d3 ^7.9.2` (3 archivos) y `@google/genai ^3.3.0`
(1 archivo). **`recharts ^3.10.1` no lo usa ningún archivo** → no importarla.
`@types/d3` debe ir en `devDependencies`, no en `dependencies`.

| Feature | Archivos nuevos | Cableado (archivos editados que hay que traer) | Tests |
|---|---|---|---|
| Vista previa de impresión / CV imprimible | `src/lib/print-preview.ts`, `src/lib/print-meta.ts`, `src/components/print-button.tsx`, `print-document-chrome.tsx`, `print-preview-toolbar.tsx`, `print-preview-page-guides.tsx`, `apps/web/src/app/print-preview/page.tsx` | `apps/web/src/app/(site)/cv/page.tsx`, `src/components/case-study.tsx`, `apps/admin/…/auditoria/page.tsx` | 5 |
| Búsqueda en el panel y en proyectos | `src/lib/admin-search.ts`, `src/lib/audit-search.ts`, `src/lib/projects-filter.ts`, `src/components/admin/dashboard-search.tsx`, `src/components/projects-search-list.tsx` | `src/lib/data.ts` (+122/−23), `apps/admin/…/(panel)/page.tsx`, `apps/admin/…/auditoria/page.tsx`, `apps/web/src/app/(site)/proyectos/page.tsx` | 3 |
| Analítica de rendimiento con D3 | `src/lib/analytics/performance.ts`, `date-range.ts`, `performance-d3.ts`, `src/components/admin/performance-d3-charts.tsx` | `apps/admin/…/analitica/page.tsx`, `src/lib/analytics/report.ts` (+122/−62) | 3 |
| Validación de formularios | `src/lib/form-validation.ts`, `src/components/field-error.tsx` | `src/components/admin/login-form.tsx` (+109/−20), `src/components/contact-form.tsx` (+100/−19) | 1 |
| Endurecimiento de origen de petición | `src/lib/request-origin.ts` | `apps/web/src/app/api/analytics/route.ts`, `api/assistant/route.ts`, `api/assistant/feedback/route.ts` | 0 (cubrir) |
| Asistente con Gemini | `src/lib/assistant/gemini.ts`, `src/lib/assistant/roles.ts` | `apps/web/src/app/api/assistant/route.ts` (+113/−18), `src/lib/assistant/llm.ts`, `answer.ts` (+129/−11), `src/components/assistant-chat.tsx` (+122/−38) | 2 |

**Código muerto detectado en la rama** (importado por nadie y sin tests):
`performance-d3-secondary.tsx` (310 líneas), `performance-d3-timeline.tsx`
(598) y `assistant-controls.tsx`. Son ~900 líneas: o se cablean a la página de
analítica (para lo que fueron escritas) o se descartan. Decisión del dueño.

## Qué NO importar (regresiones contra el contrato del repo)

| Archivo | Cambio en la rama | Por qué se rechaza |
|---|---|---|
| `package.json` | `type-check`, `dev:admin` y `check:metrics` reescritos con `npm run --workspace=…`; sin salto de línea final | `AGENTS.md`: **pnpm, nunca npm/yarn**. Sí tomar las 3 dependencias nuevas |
| `.env.example` | de 92 a 27 líneas: pierde todos los comentarios explicativos, no incluye `CONTACT_RATE_LIMIT_PER_HOUR` (la añadió después la PR #67) y declara `GEMINI_API_KEY` sin entrada en `ENV_DOCS` | `.env.example` es la fuente de verdad de la documentación viva; así rompería `pnpm docs:check` |
| `.github/workflows/ci.yml` | instala con npm si no hay lockfile pnpm y **elimina la puerta dura** `pnpm audit --prod --audit-level=high`; reordena jobs (`quality`) | Debilita el CI justo cuando más se necesita (ver el informe del incidente del mismo día) |
| `scripts/check-secrets.mjs` | sustituye `git ls-files` por un walk del sistema de archivos con `SKIP_DIRS` | El guard está definido sobre **archivos versionados**; el walk mete ruido no versionado |
| `src/db/index.ts` | +321 líneas: capa **mock en memoria** con seeds (`MockAdminUser`, `appendMockRows`, contenido de `@/lib/content`) | Es el sustituto de PostgreSQL del entorno AI Studio. En `main` arriesga servir datos falsos; si se quiere conservar, tras flag explícito y log ruidoso, nunca por defecto |
| `scripts/dev.mjs`, `build.mjs`, `start.mjs` | variantes de la búsqueda de `node_modules/.bin/next` | Es la familia de commits que rompió el build en `main`; la corrección buena ya está en `scripts/next-bin.mjs` (PR #81) |
| `next.config.ts` | `output: "standalone"` y `allowedDevOrigins: [..., "*.run.app"]` | Solo procede si se despliega en Cloud Run; el despliegue vigente es Vercel |
| `src/styles/globals.css` | 610 → 1.474 líneas: sistema de diseño nuevo (fondo `#f8f9fc`, tinta `#0f2038`, acento rojo `#b8292b`, cobalto `#164488`, tokens CWV good/warn/poor) | Sustituye la paleta vigente en `main` (papel cálido `#faf7f0` + cobre `#a8542a`, con las capas navy/champagne de las PRs #75–#76). Es una **decisión de diseño**, no un merge: PR propia con el dueño delante |
| `bun.lock` | resuelto con npm/otras versiones | Regenerar con `bun install --lockfile-only` una vez cerradas las dependencias |
| `.github/workflows/deploy.yml` | despliegue a Vercel con `VERCEL_TOKEN` desde Actions | Duplica la integración Git de Vercel (que ya despliega web y admin) y consume minutos de Actions, hoy el recurso escaso |

Los 7 archivos con solape requieren reconciliación manual: en los cuatro de
documentación/entorno gana `main` (contrato docs-sync + `CONTACT_RATE_LIMIT_PER_HOUR`),
añadiendo solo `GEMINI_API_KEY` con su entrada en `ENV_DOCS` y su comentario; en
`mensajes/page.tsx`, `actions/contact.ts` y `validation.ts` hay que combinar el
endurecimiento de la PR #67 (Zod, rate-limit configurable) con lo que la rama
aporta (validación de formularios, `request-origin`).

## Plan de integración por etapas

Cada etapa es una PR independiente contra `main`, con la verificación estándar
(`pnpm lint`, `type-check`, `vitest run`, `docs:check`, `check:split`,
`check:agents`, `check:scripts`, `check:secrets`, `madge:circular`, `dup`,
`build`) y E2E cuando toque panel o web pública.

0. **Prerrequisitos:** restaurar la facturación de Actions, fusionar la PR #81 y
   tener CI verde. Sin esto ninguna etapa se puede validar ni fusionar.
1. **Cimientos sin UI:** dependencias (`d3`, `@types/d3` en dev,
   `@google/genai`), `src/lib/request-origin.ts` + su cableado en las 3 rutas
   API, `form-validation` + `field-error` + `login-form`/`contact-form`, y
   `GEMINI_API_KEY` documentada (`.env.example` + `ENV_DOCS` + `pnpm docs:sync`).
2. **Datos y búsquedas:** `admin-search`, `audit-search`, `projects-filter`,
   extensión de `src/lib/data.ts`, `dashboard-search`, `projects-search-list` y
   las páginas que los consumen. Revisar que la capa de datos siga siendo
   **async en todo el contrato** (`AGENTS.md`).
3. **Analítica D3:** `analytics/performance`, `date-range`, `performance-d3`,
   `performance-d3-charts` + `analitica/page.tsx`; decidir ahí el destino de
   `performance-d3-secondary` y `performance-d3-timeline`.
4. **Impresión:** cluster `print-*` + ruta `/print-preview` + `cv/page.tsx`,
   `case-study.tsx` y `auditoria/page.tsx`. Ojo con `sitemap.xml`/`robots` si la
   ruta debe ser pública o no indexable.
5. **Opcionales, decisión del dueño:** asistente Gemini (cambia proveedor del
   RAG: revisar `LLM_*` vs `GEMINI_API_KEY` para no duplicar configuración) y
   rebrand de `globals.css` (PR de diseño propia, con contraste y modo oscuro
   verificados).

Riesgos a vigilar: `jscpd` con umbral 1 % sobre 4.171 líneas nuevas (los
componentes de impresión se parecen entre sí), `madge` (el cluster se importa
mutuamente), los umbrales de cobertura de `vitest.config.ts` (40/48/40/40 — los
15 tests nuevos ayudan) y `check:split` (nada de compartir rutas entre web y
admin fuera de lo permitido).

## Recomendación inmediata

1. **No borrar la rama**: es la única copia de esas ~5.400 líneas. Mientras se
   integra, dejarla tal cual.
2. Abrir un issue (Linear) por etapa con este informe como referencia, empezando
   por la 1, que es la de menor riesgo y la que desbloquea el resto.
3. Si se prefiere no integrar el rebrand ni el asistente Gemini, el resto del
   plan sigue siendo válido de forma independiente.
