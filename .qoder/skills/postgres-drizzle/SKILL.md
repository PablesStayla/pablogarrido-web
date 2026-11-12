---
name: postgres-drizzle
description: Procedimiento seguro para PostgreSQL, Supabase, Drizzle, esquema, consultas y migraciones.
---

# PostgreSQL y Drizzle

## Cuándo usarla
Cambios de esquema, consultas, migraciones, índices, permisos, transacciones
o integración Supabase PostgreSQL.

## Fuentes de verdad
- Esquema: src/db/schema.ts.
- Migraciones: directorio drizzle y su journal.
- Contrato de datos: src/lib/data.ts y los módulos consumidores.
- Variables: .env.example; nunca copiar valores secretos.

## Procedimiento
1. Identificar consumidor, patrón de consulta, autorización y volumen.
2. Revisar nullability, defaults, índices, claves y constraints.
3. Diseñar migración compatible y plan de rollback.
4. Generar y revisar el SQL; no editar solo el schema TypeScript.
5. Mantener consultas parametrizadas y contratos async.
6. Probar con PostgreSQL local desechable y datos sintéticos.
7. Verificar permisos mínimos y aislamiento entre aplicaciones.

## Seguridad operacional
- Nunca ejecutar migraciones u operaciones destructivas contra producción.
- DATABASE_URL y DATABASE_MIGRATION_URL son secretos de servidor.
- La conexión privilegiada de migraciones no se usa para consultas normales.
- No copiar datos personales o mensajes a fixtures, logs ni evals.
- No utilizar db:reset sobre instancias remotas.

## Entrega
Migración revisada, pruebas de integridad y autorización, impacto de despliegue
y plan de recuperación.


> Qoder project-native copy. Canonical portable source: `.agents/skills/postgres-drizzle/SKILL.md`. Keep both copies synchronized when changing this Skill.
