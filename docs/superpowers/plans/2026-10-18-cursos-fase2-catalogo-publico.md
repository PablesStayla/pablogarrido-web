# Fase 2 — Catálogo público, ficha de venta y SEO (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hacer visibles los cursos publicados en el sitio público: listado `/cursos`, ficha `/cursos/[slug]` con ficha de venta (precio, CTA de compra sin pago aún — pago es Fase 3), schema.org Course/Offer/FAQ, Open Graph por curso y sitemap/robots dinámicos. Todo solo para cursos con `status = "published"`.

**Architecture:** Lecturas públicas con `cache()` en `src/lib/data.ts` (patrón `getProjects`), páginas públicas en `src/app/(site)/cursos/` siguiendo `src/app/(site)/proyectos/page.tsx` (revalidate 120, canonical metadata), JSON-LD schema.org insertado vía `generateMetadata` dinámica, `sitemap.ts` + `robots.ts` en `src/app/` (Next 16 Metadata Route), CTA "Comprar" deshabilitado hasta Fase 3.

**Tech Stack:** Next.js 16 App Router (Server Components, ISR, Metadata Route), Drizzle + libSQL, Zod (ya definido en Fase 1), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-10-18-cursos-pagos-design.md` (§5 tablas, §6.4 lecturas, §7 rutas públicas, §8 SEO/schema/OG, §12 fases).

## Global Constraints

- Regla de oro de Pablo: **cada área a tope antes de la siguiente** — Fase 2 termina con PR propio, CI 3/3 y gates verdes; no se inicia Fase 3 antes.
- UI y comentarios en **español (es-CL)**. Biome: comillas dobles, punto y coma, 100 columnas, LF. Sin dependencias nuevas en esta fase (no añadir librerías de markdown; render simple de párrafos).
- Patrones obligatorios: `getProjects()`/`getProjectsFromDb()` en `src/lib/data.ts` (`cache()` para públicas, `const db = await getDb();` primero); página pública como `src/app/(site)/proyectos/page.tsx` (`export const revalidate = 120;`, `metadata` con `alternates.canonical`, `PageHeader`-style heading, grid de tarjetas); componente tarjeta como `ProjectCard` en `src/components/project-card.tsx`; ISR con `revalidatePath` en acciones (añadir `/` y `/cursos` a `refreshPublicPages` y a las acciones de `courses.ts`).
- Solo cursos `status === "published"` son visibles públicamente; borradores nunca aparecen ni son accesibles por slug (404).
- No tocar archivos de los PRs abiertos salvo lo regenerado por `pnpm docs:sync`. `src/lib/data.ts` y `src/lib/actions/content.ts` son del repo base, no de PRs abiertos: se pueden tocar (añadir lecturas + revalidación de `/cursos`).
- Gates por task: `pnpm lint` + `pnpm type-check` + `pnpm test`. Cierre de fase: además `pnpm docs:check`, `pnpm check:agents`, `pnpm build`, `pnpm test:e2e`.
- Commits pequeños por tarea, `feat(cursos): ...` en español.
- Next 16: `params` y `searchParams` son Promises (`await params`); `generateMetadata` recibe `{ params }` con `params` promesa.

---

### Task 1: Lecturas públicas + utilidad de render + revalidación pública

**Files:**
- Modify: `src/lib/data.ts` (agregar `getPublishedCourses`, `getCourseBySlug`, exportar `CourseRow` si no está exportado)
- Modify: `src/lib/actions/content.ts` (añadir `"/cursos"` a `refreshPublicPages`)
- Modify: `src/lib/actions/courses.ts` (añadir `revalidatePath("/")` y `revalidatePath("/cursos")` tras mutaciones)
- Create: `src/lib/markdown.ts` (utilidad simple: dividir por `\n\n`, envolver en `<p>`, escapar HTML — sin dependencias)
- Test: `src/lib/data.test.ts` (extender)

**Interfaces (Produce):**
- `getPublishedCourses(): Promise<CourseRow[]>` (cached, `where status = "published"`, order sortOrder,id)
- `getCourseBySlug(slug: string): Promise<CourseRow | undefined>` (cached, publicado)
- `renderCourseMarkdown(md: string): string` (HTML simple de párrafos)

- [ ] Paso 1: tests que fallan en `src/lib/data.test.ts` con `makeTestDb()`: insertar 2 cursos publicados + 1 borrador; `getPublishedCourses` devuelve solo los 2 publicados ordenados; `getCourseBySlug` devuelve el publicado por slug y `undefined` para borrador/slug inexistente.
- [ ] Paso 2: `pnpm test` → FALLA.
- [ ] Paso 3: implementar las dos lecturas en `src/lib/data.ts` (`cache()`, `getDb()` primero, sin catch en admin/públicas según contrato).
- [ ] Paso 4: crear `src/lib/markdown.ts` con `renderCourseMarkdown` (escapar `<>&"`, divs/párrafos por doble salto de línea).
- [ ] Paso 5: `refreshPublicPages()` añade `revalidatePath("/cursos")`; `courses.ts` añade `revalidatePath("/")` + `revalidatePath("/cursos")` tras cada mutación.
- [ ] Paso 6: `pnpm test` → VERDE. `pnpm lint` + `pnpm type-check`. Commit `feat(cursos): lecturas públicas y revalidación de /cursos`.

### Task 2: Página pública `/cursos` (listado)

**Files:**
- Create: `src/app/(site)/cursos/page.tsx`
- Create: `src/components/course-card.tsx` (tarjeta pública: título, slug-badge, precio CLP, resumen, enlace a ficha)
- Test: cubierto por E2E (Task 7)

**Interfaces (Consume):** `getPublishedCourses`, `renderCourseMarkdown` (opcional para resumen).

- [ ] Paso 1: `src/app/(site)/cursos/page.tsx` siguiendo `proyectos/page.tsx`: `export const revalidate = 120;`, `metadata` `{ title: "Cursos", alternates: { canonical: "/cursos" }, description }`, `getPublishedCourses()`, grid de `CourseCard`, heading "Cursos", estado vacío en español.
- [ ] Paso 2: `src/components/course-card.tsx`: `CourseCard({ course })` con título (`<h3>`), precio `Intl.NumberFormat("es-CL", style currency CLP)`, enlace `<Link href="/cursos/[slug]">`.
- [ ] Paso 3: verificar con `pnpm dev` (o `pnpm build` como humo) que `/cursos` lista el curso semilla y oculta borradores.
- [ ] Paso 4: gates + commit `feat(cursos): listado público de cursos publicados`.

### Task 3: Página pública `/cursos/[slug]` (ficha de venta + SEO)

**Files:**
- Create: `src/app/(site)/cursos/[slug]/page.tsx`
- Create: `src/app/(site)/cursos/[slug]/opengraph-image.tsx` (satori, fuente Fraunces embebida como en `src/app/opengraph-image.tsx`, regla: div con >1 hijo necesita `display` explícito)

**Interfaces (Consume):** `getCourseBySlug`, `renderCourseMarkdown`, `clp` formatter.

- [ ] Paso 1: `generateMetadata({ params })` dinámico (Next 16: `params` promesa): title = curso.title, description = summary, alternates canonical `/cursos/[slug]`, openGraph con título/descripción/images (opengraph-image dinámica), robots index.
- [ ] Paso 2: `notFound()` si slug inexistente o curso no publicado.
- [ ] Paso 3: JSON-LD schema.org insertado en la página (Course + Offer con `price` priceClp y `priceCurrency "CLP"`, `availability` según publicado; FAQ opcional con preguntas genéricas del curso) vía objeto `application/ld+json` en `<script>`.
- [ ] Paso 4: Ficha: título h1, badge estado, precio CLP grande, resumen, landing renderizado con `renderCourseMarkdown`, botón CTA "Comprar curso" disabled con hint "Venta disponible próximamente" (pago = Fase 3).
- [ ] Paso 5: `opengraph-image.tsx` dinámica que reciba `params` y renderice título del curso (satori, Fraunces base64 como `og-font.ts`, display explícito en divs con varios hijos).
- [ ] Paso 6: gates + `pnpm build` humo + commit `feat(cursos): ficha pública de curso con SEO y schema.org`.

### Task 4: Sitemap y robots dinámicos

**Files:**
- Create: `src/app/sitemap.ts` (Metadata Route: `/`, `/cursos`, `/cursos/[slug]` publicados, lastmod desde updatedAt)
- Create: `src/app/robots.ts` (Metadata Route: allow, sitemap URL)
- (Verificar primero si ya existen; si existen, extendiéndolos en lugar de crear.)

**Interfaces (Consume):** `getPublishedCourses`, `getCourseBySlug` (para lastmod).

- [ ] Paso 1: verificar existencia de `src/app/sitemap.ts` / `src/app/robots.ts`; crear o extender.
- [ ] Paso 2: `sitemap()` devuelve entradas estáticas + cursos publicados con `lastmod: course.updatedAt`.
- [ ] Paso 3: `robots()` devuelve reglas de allow + sitemap absoluta (usar `NEXT_PUBLIC_SITE_URL` con fallback local).
- [ ] Paso 4: verificar `https://sitio/sitemap.xml` y `/robots.txt` en build humo (o inspeccionar salida de `pnpm build`).
- [ ] Paso 5: gates + commit `feat(cursos): sitemap y robots dinámicos con cursos`.

### Task 5: Tests unitarios públicos

**Files:**
- Modify: `src/lib/data.test.ts` (extender si Task 1 dejó casos pendientes; asegurar cobertura de lecturas públicas)
- Create: `src/lib/markdown.test.ts` (renderCourseMarkdown: párrafos, escape HTML, vacío)

**Interfaces (Consume):** Task 1.

- [ ] Paso 1: tests de `renderCourseMarkdown`: texto simple → `<p>`, `<` escapado, string vacía → sin romper.
- [ ] Paso 2: `pnpm test` → VERDE. `pnpm lint` + `pnpm type-check`.
- [ ] Paso 3: commit `test(cursos): pruebas de lecturas públicas y render de markdown`.

### Task 6: E2E público del catálogo

**Files:**
- Create: `tests/e2e/cursos-publico.spec.ts`

**Interfaces (Consume):** helpers `appReady` (`tests/e2e/helpers.ts`); DB e2e aislada con semilla (curso publicado + borrador).

- [ ] Paso 1: E2E (patrón `public.spec.ts`): (a) `/cursos` muestra el curso publicado y su precio; (b) no muestra el borrador; (c) clic en curso → `/cursos/[slug]` renderiza título, precio, resumen y botón "Comprar curso" deshabilitado; (d) `/cursos/slug-inexistente` → 404; (e) `/sitemap.xml` contiene `/cursos` y `/cursos/[slug]`; `/robots.txt` contiene sitemap.
- [ ] Paso 2: `pnpm test:e2e` suite completa → 30+5 (cursos panel) + nuevos públicos, todo verde.
- [ ] Paso 3: commit `test(cursos): E2E del catálogo público de cursos`.

### Task 7: Cierre de fase "a tope"

**Files:**
- Modify: `AGENTS.md`/`README.md` solo si `pnpm docs:sync` lo exige.

- [ ] Paso 1: `pnpm docs:sync` → `pnpm docs:check`.
- [ ] Paso 2: batería completa ordenada: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm check:agents`, `pnpm build`, `pnpm test:e2e` — todo verde.
- [ ] Paso 3: push rama `feat/cursos-pagos` y PR `feat(cursos): fase 2 - catálogo público, ficha y SEO` (título ASCII, cuerpo 10 secciones).
- [ ] Paso 4: verificar CI 3/3 verde. **Fase 2 cerrada** — recién entonces se escribe el plan de Fase 3 (Mercado Pago).

---

## Roadmap de fases (cada una con su propio plan al iniciarla)

| Fase | Alcance | Plan |
|---|---|---|
| 1 | Datos + panel | ✅ cerrado (main) |
| 2 | Catálogo público, ficha, SEO | ✅ este |
| 3 | Mercado Pago: preferencias, webhook, eventos, MP simulado | al cerrar F2 |
| 4 | Acceso: tokens, cookie, biblioteca, lector KaTeX, descargas, emails | al cerrar F3 |
| 5 | Ventas: métricas, reenvío, revocación, export, analítica | al cerrar F4 |
| 6 | Deploy Vercel + Turso prod + webhook MP + go-live | al cerrar F5 |
| 7 | Docs vivas, gate axe-core, tarea evals candidata | al cerrar F6 |
