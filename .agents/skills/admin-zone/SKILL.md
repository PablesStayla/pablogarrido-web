---
name: admin-zone
description: Proceso estándar para añadir o modificar una zona CRUD en el panel de administración de PEGM-web (PostgreSQL, Zod, server actions, caché, página en apps/admin y pruebas). Úsala al crear nuevas secciones administrables bajo /admin.
---

# Añadir una zona CRUD al panel (`/admin`)

## Cuándo usarla
Al incorporar o extender una entidad administrable desde el panel (`apps/admin`) que también pueda exponerse en `apps/web`.

## Pasos

1. **Esquema PostgreSQL (`src/db/schema.ts`):**
   - Define la tabla con `pgTable` (`serial("id").primaryKey()`, columnas tipadas y `sortOrder` / `updatedAt` según corresponda).
   - Genera la migración con `pnpm db:generate` y actualiza la semilla si aplica (`src/db/seed.ts`).

2. **Validación Zod (`src/lib/validation.ts`):**
   - Reutiliza `nonEmptyString`, `sortable` y `z.coerce.number().int().positive()` para IDs en lugar de `Number(...)` crudo.
   - Agrega pruebas unitarias en `src/lib/validation.test.ts` (casos válidos, espacios en blanco, vacíos y bordes).

3. **Capa de datos (`src/lib/data.ts`):**
   - Contrato **100 % `async`**: empieza con `const db = await getDb()`.
   - Separa lectura administrativa (`adminAll*`, sin caché) de lectura pública (`get*`, envuelta en `cache()` + `cachePublic` con `tags` específicos y fallback a contenido semilla si falla la BD).

4. **Server Actions (`src/lib/actions/`):**
   - Marca `"use server"`; solo exporta funciones `async` (helpers de parseo viven en `src/lib/form-helpers.ts` o privados sin `export`).
   - Verifica sesión al inicio con `await requireAdminSession()`.
   - Valida con `safeParse`; ante error redirige a `/admin/<zona>?error=invalid`.
   - Ejecuta `await db.insert/update/delete` (Drizzle PG, nunca `.run()` ni `.all()`) y registra en auditoría (`await audit(...)`).
   - Invalida rutas e IDs de caché (`revalidatePath("/admin/<zona>")` + `updateTag("<tag>")`) y redirige con `?saved=1` o `?deleted=1`.

5. **Página del panel (`apps/admin/src/app/admin/(panel)/<zona>/page.tsx`):**
   - Verifica sesión en SSR con `await requireAdminPage()`.
   - Lee `searchParams` (Next 16 es `Promise`) y muestra `<Flash saved={"saved" in params} deleted={"deleted" in params} error={errorText(params.error)} />`.
   - Usa `<PageHeader>`, `Field` / `TextArea` (`src/components/admin/ui.tsx`), `SubmitButton` y `ConfirmButton`.
   - Añade el enlace en `NAV` de `src/components/admin/admin-shell.tsx` si corresponde.

6. **Pruebas y verificación:**
   - Unitarias (Vitest) para esquema y acción + E2E (`tests/e2e/`) cuando aplique.
   - Si cambia ruta pública/admin o variables, ejecuta `pnpm docs:sync`.
   - Deja en verde: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm docs:check`, `pnpm check:agents`, `pnpm check:split` y `pnpm build`.

