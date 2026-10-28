# Despliegue PEGM — Supabase PostgreSQL + dos proyectos Vercel

**Estado: migración en PR borrador. NO desplegar a producción sin CI y QA.**

| Proyecto | Root Directory | Dominio |
|---|---|---|
| `pablogarrido-web` | `apps/web` | `pablogarrido.vercel.app` |
| `pegm-admin` (pendiente de creación) | `apps/admin` | alternativa de dominio por validar |

Los dos proyectos leen la misma BD **de su entorno**: Supabase preview para
ambas vistas previas, Supabase producción para ambas versiones finales.
**No vincular jamás preview a producción.** El panel se mantiene privado.

## Entorno (variables solo en los proyectos correspondientes)

<!-- BEGIN:docs-sync:env -->
| Variable | Detalle |
|---|---|
| `DATABASE_URL` | URL privada PostgreSQL de Supabase (solo servidor Node.js) |
| `DATABASE_MIGRATION_URL` | Conexión privilegiada exclusiva para migraciones DDL |
| `AUTH_SECRET` | Secreto para firmar sesiones del admin; obligatorio en producción |
| `ADMIN_EMAIL` | Correo administrador inicial; solo el proyecto admin |
| `ADMIN_PASSWORD` | Contraseña administrador inicial; solo el proyecto admin |
| `RATE_LIMIT_SECRET` | Clave HMAC para rate-limit público; nunca publicar |
| `NEXT_PUBLIC_SITE_URL` | URL del frontend público (sitemap, SEO, canonical) |
| `NEXT_PUBLIC_PUBLIC_SITE_URL` | URL pública para enlace desde el panel |
<!-- END:docs-sync:env -->

En el frontend: `DATABASE_URL`, `RATE_LIMIT_SECRET` y
`NEXT_PUBLIC_SITE_URL`. En admin: `DATABASE_URL`, `AUTH_SECRET`,
`RATE_LIMIT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, y
`NEXT_PUBLIC_PUBLIC_SITE_URL`.

`DATABASE_URL` solo debe usarse del lado servidor; verificar accesos mínimos
y mantener RLS activa en todas las tablas. Jamás exponer password de PG,
`DATABASE_URL` o credenciales de admin como `NEXT_PUBLIC_*`.

## Migración inicial y verificación

1. Crear bases de preview y producción independientes en Supabase (autorizar
   la conexión de la integración cuando esté disponible).
2. **Aplicar el esquema PostgreSQL primero**: SQL inicial de
   `drizzle/0000_supabase_postgres.sql`, usando una sesión privilegiada
   controlada. Para migraciones posteriores, hay que normalizar metadatos
   de Drizzle Kit y regenerar snapshots ANTES de producción.
3. Si ya existen datos SQLite, ejecutar el exportador read-only y el
   importador con validaciones del documento de migración.
4. Regenerar `pnpm-lock.yaml` mediante `pnpm install --lockfile-only`.
5. Levantar PostgreSQL local `pegm_e2e`, ejecutar `pnpm test`,
   `pnpm test:e2e`, `pnpm run type-check`, `pnpm lint`,
   `pnpm docs:check`, `pnpm run build` y auditoría.
6. Configurar Vercel `apps/web` y `apps/admin` con variables distintas;
   empezar solo con previews protegidos.
7. Probar la autenticación del panel, revocación, formulario, analítica,
   edición de proyectos y propagación al frontend antes de publicar.

**Bloqueador actual:** no se ha podido generar un lockfile válido ni instalar
paquetes y verificar compilación en esta sesión. La migración no está aprobada.
Ver [migración](docs/migracion-supabase.md) y
[arquitectura web/admin](docs/arquitectura-web-admin.md).
