# Runbook — Restore de base de datos (Supabase → verificación)

> **Estado:** NO VERIFICADO hasta que el dueño ejecute el restore real con `PRODUCTION_DATABASE_URL` + `BACKUP_ENCRYPTION_KEY`. RPO objetivo ≤ 24 h (backup semanal) · RTO objetivo ≤ 4 h.

## Cuándo usarlo
Pérdida/corrupción de datos en producción, o prueba trimestral de DR.

## Prerequisitos
- Backup semanal cifrado disponible (`.github/workflows/backup.yml`, artifacts o almacenamiento externo).
- `BACKUP_ENCRYPTION_KEY` y `PRODUCTION_DATABASE_URL` disponibles para el responsable (nunca en el repo ni en chat).
- Base de destino aislada (proyecto Supabase de staging o Postgres efímero en CI).

## Pasos
1. Identificar el backup más reciente válido (fecha, tamaño, checksum si existe).
2. Descifrar localmente con `BACKUP_ENCRYPTION_KEY`; **nunca** pegar la clave en logs.
3. Restaurar en la base aislada: `pg_restore` / `psql -f` según formato del backup.
4. Verificar integridad mínima:
   - Conteos contra lo conocido: `courses = 2`, `lessons = 2` (a 2026-11-11).
   - `ai_suggestions` existe con RLS habilitado; FK `lessons_course_id_courses_id_fk` presente (`pg_constraint`).
   - `SELECT count(*) FROM assistant_chunks;` (26 al 2026-11-11).
5. Registrar: fecha, operador, duración, backup usado, resultado de verificación. Actualizar `docs/enterprise-elevation-plan.md` §1 y cerrar Linear PRA-5.
6. Solo entonces, si aplica, apuntar la app al destino restaurado (en Vercel: `DATABASE_URL` de los dos proyectos) y hacer humo: login admin, `/cursos`, `/api/health`.

## Fallo durante restore
- Detener; no apuntar producción al destino a medias.
- Probar el backup anterior; si dos fallan, escalar a soporte de Supabase con horario y referencia de proyecto.

## Post-mortem
Actualizar este runbook con lo que falló. Cada restore real cuenta como evidencia KPI.
