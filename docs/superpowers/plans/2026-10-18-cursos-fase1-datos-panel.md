# Fase 1 — Datos y panel: cursos, lecciones y plantillas (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modelo de datos y CRUD de administración para cursos (con lecciones ordenables) y
plantillas descargables, siguiendo los patrones existentes del panel — sin UI pública ni
pagos todavía (eso es Fase 2+).

**Architecture:** Tres tablas nuevas en Turso/Drizzle (`courses`, `lessons`, `templates`)
con migración generada; validación Zod por entidad; capa de datos admin en `data.ts`;
acciones de servidor en un archivo nuevo `src/lib/actions/courses.ts` (precedente:
`messages.ts`); páginas CRUD en `/admin/cursos`, `/admin/cursos/[id]` (lecciones) y
`/admin/plantillas` con los primitivos existentes; seed idempotente + E2E del panel.

**Tech Stack:** Next.js 16 (App Router, server actions), Drizzle ORM + libSQL (Turso),
Zod, Vitest (BD en memoria con `makeTestDb`), Playwright (panel, puerto 3100).

**Spec:** `docs/superpowers/specs/2026-10-18-cursos-pagos-design.md` (§5, §6.4, §7, §12).

## Global Constraints

- Regla de oro de Pablo: **cada área a tope antes de la siguiente** — Fase 1 termina con
  PR propio, CI 3/3 y todos los gates verdes; no se inicia Fase 2 antes.
- UI y comentarios en **español (es-CL)**. Biome: comillas dobles, punto y coma, 100
  columnas, LF. Sin dependencias nuevas en esta fase.
- Patrones obligatorios (no inventar): tabla como `projects` en `src/db/schema.ts:40`
  (snake_case, `timestamp_ms` con `$defaultFn`, sin claves foráneas — convención del repo),
  acción como `saveProject` en `src/lib/actions/content.ts:161` (guard `requireAdminSession`,
  `safeParse`, `audit`, `redirect` con flags), página como
  `src/app/admin/(panel)/proyectos/page.tsx` (form inline, `<details>`, `SubmitButton`,
  `ConfirmButton`, `Flash`), tests como `src/lib/data.test.ts` con `makeTestDb()`.
- Estados en texto (`"draft" | "published"`), no `<select>` (no existe el patrón; usar
  checkbox como `featured` o campo oculto como `kind` en habilidades).
- Gates por task: `pnpm lint` + `pnpm type-check` + `pnpm test`. Cierre de fase: además
  `pnpm docs:check`, `pnpm check:agents`, `pnpm build`, `pnpm test:e2e`.
- No tocar archivos de los PRs abiertos (#21 auth/tz, #23 ci.yml, #24 README/DEPLOY, #25
  evals) salvo lo que `pnpm docs:sync` regenere en el cierre.
- Commits pequeños por task, mensajes en español, `feat(cursos): ...`.

---

### Task 1: Tablas `courses`, `lessons`, `templates` + migración

**Files:**
- Modify: `src/db/schema.ts` (agregar al final, importar `uniqueIndex`)
- Create: `drizzle/0003_*.sql` + `drizzle/meta/0003_snapshot.json` (generados por CLI)
- Test: `src/db/schema.test.ts` (existe — extender con inserción/lectura de las 3 tablas)

**Interfaces (Produce):**
- `courses`: id, slug (único), title, summary, landingMd, priceClp, status, sortOrder,
  createdAt, updatedAt
- `lessons`: id, courseId, slug, title, contentMd, sortOrder, createdAt, updatedAt
- `templates`: id, slug (único), title, descriptionMd, priceClp, fileName, status,
  sortOrder, createdAt, updatedAt

- [ ] Paso 1: escribir en `src/db/schema.test.ts` un test que con `makeTestDb()` inserte una
  fila en `courses` (mínima: slug/title/summary/landingMd/priceClp) y la lea de vuelta.
- [ ] Paso 2: `pnpm test` → FALLA (tabla inexistente). Evidencia roja.
- [ ] Paso 3: agregar las tres tablas a `src/db/schema.ts` siguiendo `projects`
  (comentarios `/** */` en español; `uniqueIndex("courses_slug_idx").on(table.slug)` y
  equivalente en `templates`; `index("lessons_course_idx").on(table.courseId)`).
- [ ] Paso 4: `pnpm db:generate` → revisar el SQL generado (`drizzle/0003_*.sql`): CREATE
  TABLE ×3, sin ALTER sobre tablas existentes.
- [ ] Paso 5: `pnpm test` → VERDE. `pnpm lint` + `pnpm type-check`.
- [ ] Paso 6: commit `feat(cursos): tablas courses, lessons y templates con migración`.

### Task 2: Esquemas Zod

**Files:**
- Modify: `src/lib/validation.ts`
- Test: `src/lib/validation.test.ts` (extender)

**Interfaces (Produce):** `courseSchema`/`CourseInput`, `lessonSchema`/`LessonInput`,
`templateSchema`/`TemplateInput` — patrón `projectSchema` (`nonEmptyString`, `sortable`).

- [ ] Paso 1: tests que fallan: (a) `courseSchema` acepta un curso válido y aplica defaults
  (`status: "draft"`, `sortOrder: 0`); (b) rechaza slug inválido (`"Mayúsculas y ñ"`,
  espacios), precio negativo y no-entero; (c) `lessonSchema` exige `contentMd`;
  (d) `templateSchema` exige `fileName`. Verificar `parsed.error?.issues[0].path`.
- [ ] Paso 2: `pnpm test` → FALLA (no existen los esquemas).
- [ ] Paso 3: implementar en `src/lib/validation.ts`: `slugSchema` local
  (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, máx 120), precios `z.number().int().min(0).max(100000000)`,
  `status: z.enum(["draft", "published"]).default("draft")`; tipos exportados.
- [ ] Paso 4: `pnpm test` → VERDE. `pnpm lint` + `pnpm type-check`.
- [ ] Paso 5: commit `feat(cursos): esquemas Zod de curso, lección y plantilla`.

### Task 3: Capa de datos (lecturas admin)

**Files:**
- Modify: `src/lib/data.ts`
- Test: `src/lib/data.test.ts` (extender)

**Interfaces (Produce):**
- `adminAllCourses(): Promise<CourseRow[]>` (orden: sortOrder, id)
- `adminGetCourse(id: number): Promise<CourseRow | undefined>`
- `adminCourseLessons(courseId: number): Promise<LessonRow[]>`
- `adminAllTemplates(): Promise<TemplateRow[]>`
- Tipos de fila exportados (patrón `PublicProject`; incluir `updatedAt: Date`).

- [ ] Paso 1: tests que fallan con `makeTestDb()`: insertar 2 cursos + 2 lecciones + 1
  plantilla y verificar orden, filtro por courseId y lectura por id.
- [ ] Paso 2: `pnpm test` → FALLA.
- [ ] Paso 3: implementar las 4 funciones (`const db = await getDb();` primero; sin
  `cache()` — solo reads públicos la usan).
- [ ] Paso 4: `pnpm test` → VERDE. Gates + commit
  `feat(cursos): capa de datos admin para cursos, lecciones y plantillas`.

### Task 4: Seed idempotente

**Files:**
- Modify: `src/lib/content.ts` (nuevos `seedCourses`, `seedLessons`, `seedTemplates`)
- Modify: `src/db/seed.ts` (insertarlos en la misma transacción)
- Test: cubierto por `src/lib/data.test.ts` + verificación E2E del panel (Task 8).

**Interfaces (Consume):** tablas de Task 1. **Produce:** un curso publicado de ejemplo
("Fundamentos de flotación", 2 lecciones) y una plantilla ("Balance de masa — plantilla",
`fileName: "balance-masa.xlsx"`).

- [ ] Paso 1: agregar los arrays semilla en `src/lib/content.ts` (mismo estilo que
  `seedProjects`, con `sortOrder` por índice).
- [ ] Paso 2: en `seed.ts`, tras las entidades existentes, insertar las tres colecciones
  dentro de la transacción existente (la idempotencia ya está resuelta por el guard de
  `seedIfEmpty`).
- [ ] Paso 3: `pnpm test` verde + `pnpm db:reset` en local para verificar arranque limpio
  (evidencia: BD local siembra sin error).
- [ ] Paso 4: commit `feat(cursos): semilla de curso, lecciones y plantilla de ejemplo`.

### Task 5: Acciones de servidor (`courses.ts`)

**Files:**
- Create: `src/lib/actions/courses.ts`
- (No test unitario: el patrón del repo no testea acciones por separado — `redirect()`;
  se cubren con E2E en Task 8.)

**Interfaces (Produce):** `saveCourse`, `deleteCourse`, `saveLesson`, `deleteLesson`,
`saveTemplate`, `deleteTemplate` — firma `(formData: FormData) => Promise<void>`, con
guard `requireAdminSession()`, `audit` (eventos `content.*_course` / `*_lesson` /
`*_template`), y redirects `?saved=1|?deleted=1|?error=invalid|?error=missing-id`.

- [ ] Paso 1: crear el archivo con `"use server";` copiando estructura de `content.ts`
  (helpers `str/num/bool/lines/csv/idOrThrow` — importarlos si son reutilizables o
  duplicarlos localmente sin exportarlos desde `content.ts`, que es `"use server"`).
- [ ] Paso 2: `saveCourse`/`deleteCourse` → `revalidatePath("/admin/cursos")`.
- [ ] Paso 3: `saveLesson`/`deleteLesson` → `revalidatePath("/admin/cursos")` +
  `revalidatePath(\`/admin/cursos/${courseId}\`)` (leer `courseId` del formData).
- [ ] Paso 4: `saveTemplate`/`deleteTemplate` → `revalidatePath("/admin/plantillas")`.
- [ ] Paso 5: `pnpm lint` + `pnpm type-check` + `pnpm test` → VERDE. Commit
  `feat(cursos): acciones de servidor del panel de cursos y plantillas`.

### Task 6: Páginas `/admin/cursos` y `/admin/cursos/[id]`

**Files:**
- Create: `src/app/admin/(panel)/cursos/page.tsx`
- Create: `src/app/admin/(panel)/cursos/[id]/page.tsx`
- Test: cubierto por E2E (Task 8).

**Interfaces (Consume):** Task 3 reads, Task 5 actions, primitivos `ui.tsx`, iconos.

- [ ] Paso 1: `cursos/page.tsx` — patrón exacto de `proyectos/page.tsx`: `PageHeader`,
  `Flash`, disclosure "+ Añadir nuevo curso" con `CourseForm` inline (title, slug, summary,
  landingMd como `TextArea`, priceClp `type="number"`, status como `Checkbox` "Publicado",
  sortOrder), lista con disclosure "Editar" por curso, link "Lecciones →" a
  `/admin/cursos/[id]`, y form de borrado con `ConfirmButton`. `metadata` con
  `robots: { index: false }`.
- [ ] Paso 2: `cursos/[id]/page.tsx` — `searchParams`/`params` como Promises (Next 16),
  `adminGetCourse` + `adminCourseLessons`; 404 (`notFound()`) si no existe; resumen del
  curso + `CourseForm` de edición + sección "Lecciones" (disclosure de creación con
  `LessonForm`: title, slug, contentMd `TextArea`, sortOrder) y edición/borrado por lección.
- [ ] Paso 3: verificar manualmente con `pnpm dev`: crear curso → guardar → crear 2
  lecciones → editar → borrar.
- [ ] Paso 4: gates + commit `feat(cursos): páginas de administración de cursos y lecciones`.

### Task 7: Página `/admin/plantillas`

**Files:**
- Create: `src/app/admin/(panel)/plantillas/page.tsx`

**Interfaces (Consume):** `adminAllTemplates`, `saveTemplate`, `deleteTemplate`.

- [ ] Paso 1: patrón plano de `proyectos/page.tsx`: form (title, slug, descriptionMd,
  priceClp, fileName con hint "ruta relativa dentro de la carpeta privada de plantillas",
  status checkbox, sortOrder) + lista con editar/borrar.
- [ ] Paso 2: gates + commit `feat(cursos): página de administración de plantillas`.

### Task 8: Navegación + E2E del panel

**Files:**
- Modify: `src/components/admin/admin-shell.tsx` (NAV)
- Modify: `src/components/icons.tsx` (si faltan iconos: agregar `book` y `download`
  estilo Feather, junto a los existentes)
- Create: `tests/e2e/panel-cursos.spec.ts`

**Interfaces (Consume):** helpers `login`/`appReady` (`tests/e2e/helpers.ts`).

- [ ] Paso 1: agregar a NAV: `{ href: "/admin/cursos", label: "Cursos", icon: icons.book }`
  y `{ href: "/admin/plantillas", label: "Plantillas", icon: icons.download }`.
- [ ] Paso 2: E2E (patrón `panel.spec.ts`): (a) login → `/admin/cursos` muestra el curso
  semilla; (b) crear curso de prueba → `?saved=1` + aparece en la lista; (c) abrir
  `/admin/cursos/[id]` del semilla → crear lección → aparece; (d) `/admin/plantillas`
  muestra la semilla; (e) borrar plantilla de prueba con `ConfirmButton` (escuchar el
  `dialog` con `page.on("dialog")`).
- [ ] Paso 3: `pnpm test:e2e` → VERDE (arranca su BD 3100 aislada; semilla fresca).
- [ ] Paso 4: commit `test(cursos): navegación y E2E del panel de cursos y plantillas`.

### Task 9: Cierre de fase "a tope"

**Files:**
- Modify: `AGENTS.md`/`README.md` solo si `pnpm docs:sync` lo exige (rutas nuevas del
  panel). No editar bloques generados a mano.

- [ ] Paso 1: `pnpm docs:sync` → `pnpm docs:check` (regenerar rutas si el motor las lista).
- [ ] Paso 2: batería completa: `pnpm lint`, `pnpm type-check`, `pnpm test`,
  `pnpm check:agents`, `pnpm build`, `pnpm test:e2e` — todo verde, en ese orden.
- [ ] Paso 3: push de la rama `feat/cursos-pagos` y PR `feat(cursos): fase 1 - datos y
  panel de cursos, lecciones y plantillas` (título ASCII) con cuerpo de 10 secciones
  (problema, causa, archivos, solución, evidencia antes/después, pruebas, riesgos,
  rollback, CI, checklist).
- [ ] Paso 4: verificar CI 3/3 verde (`gh pr checks`). **Fase 1 cerrada** — recién
  entonces se escribe el plan de Fase 2 (catálogo público).

---

## Roadmap de fases (cada una con su propio plan al iniciarla)

| Fase | Alcance | Plan |
|---|---|---|
| 1 | Datos + panel (este documento) | ✅ este |
| 2 | Catálogo público, ficha de venta, SEO/schema/OG | al cerrar F1 |
| 3 | Mercado Pago: preferencias, webhook, eventos, MP simulado | al cerrar F2 |
| 4 | Acceso: tokens, cookie, biblioteca, lector KaTeX, descargas, emails | al cerrar F3 |
| 5 | Ventas: métricas, reenvío, revocación, export, analítica | al cerrar F4 |
| 6 | Deploy Vercel + Turso prod + webhook MP + go-live | al cerrar F5 |
| 7 | Docs vivas, gate axe-core, tarea evals candidata | al cerrar F6 |
