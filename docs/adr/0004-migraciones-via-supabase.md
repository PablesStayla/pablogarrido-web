# ADR 0004 — Migraciones DDL vía Supabase (post-#68), journal Drizzle desacoplado

- **Estado:** Aceptado
- **Fecha:** 2026-11-11
- **Relacionado:** PR #68; `drizzle/0004_lessons_course_fk.sql`, `drizzle/0005_ai_suggestions.sql`; `supabase_migrations.schema_migrations`
- **Supersede:** práctica histórica de `drizzle-kit migrate`

## Contexto

La base de datos de producción vive en Supabase y no usa `public.__drizzle_migrations`;
las migraciones 0004/0005 (2026-11-10/11) se aplicaron con `create_migration` en el
conector Supabase y quedaron registradas en `supabase_migrations.schema_migrations`
(`20261110234308`, `20261110234314`). Correr `drizzle-kit migrate` contra producción
hoy ignoraría ese historial y podría re-aplicar DDL fuera de control.

## Decisión

1. **No** ejecutar `drizzle-kit migrate` contra producción.
2. DDL futuro, en este orden: (a) escribir migración en `drizzle/` + actualizar `src/db/schema.ts` y `src/lib/test-db.ts`; (b) revisión en PR con CI sobre PostgreSQL efímero; (c) aplicar en producción con el conector Supabase (`create_migration`) o SQL revisado manual; (d) verificar con `list_migrations`/`execute_query` (RLS, índices, constraints); (e) actualizar `drizzle/meta/_journal.json` solo como registro documental.
3. Cambios destructivos con patrón **expand → migrate → contract**.
4. Toda tabla nueva nace con **RLS habilitado** y rol de runtime sin DDL.
5. El schema de pruebas (`test-db.ts`) se reescribe en CI para PostgreSQL (`"public"."table"` sin prefijo `public.` absoluto), replicando el patrón vigente.

## Consecuencias

- El journal de Drizzle describe el estado lógico; `supabase_migrations` es la fuente operativa.
- Riesgo de deriva entre ambos: mitigado con el checklist de (2); si aparecen fricciones, reconciliar journal antes de la siguiente migración.
- Nadie aplica migraciones desde una ruta HTTP ni durante `next build`.
