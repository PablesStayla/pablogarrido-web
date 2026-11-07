# Despliegue PEGM — Supabase PostgreSQL + dos proyectos Vercel

**Estado (28-10-2026):** web y panel publicados como proyectos independientes.
La web pasó el smoke test remoto de rutas, CV, artefactos, OG, sitemap, JSON-LD,
aislamiento y headers de seguridad. El panel conserva Vercel Authentication;
su login y analítica se comprobaron localmente contra Supabase preview.
La comprobación interactiva en producción requiere la sesión Vercel del propietario.

GitHub Actions no inició los jobs del [PR #45](https://github.com/PablesStayla/PEGM-web/pull/45)
por facturación/límite de gasto de la cuenta. Los gates se ejecutaron localmente;
el PR permanece abierto y no se integra a `main` hasta recuperar CI en verde.

| Proyecto | Root Directory | Dominio |
|---|---|---|
| `pablogarrido-web` | `apps/web` | [pablogarrido.vercel.app](https://pablogarrido.vercel.app) |
| `pegm-admin` | `apps/admin` | [pegm-admin.vercel.app](https://pegm-admin.vercel.app) |

Los dos proyectos leen la misma BD **de su entorno**: Supabase preview para
ambas vistas previas, Supabase producción para ambas versiones finales.
**No vincular jamás preview a producción.** El panel se mantiene privado.

## Entorno (variables solo en los proyectos correspondientes)

<!-- BEGIN:docs-sync:env -->
| Variable | Detalle |
|---|---|
| `DATABASE_URL` | URL privada PostgreSQL de Supabase (solo servidor Node.js) |
| `DATABASE_SSL_CA` | Certificado CA PEM para verificar TLS de Supabase (público, solo servidor) |
| `DATABASE_MIGRATION_URL` | Conexión privilegiada exclusiva para migraciones DDL |
| `AUTH_SECRET` | Secreto para firmar sesiones del admin; obligatorio en producción |
| `ADMIN_EMAIL` | Correo administrador inicial; solo el proyecto admin |
| `ADMIN_PASSWORD` | Contraseña administrador inicial; solo el proyecto admin |
| `RATE_LIMIT_SECRET` | Clave HMAC para rate-limit público; nunca publicar |
| `NEXT_PUBLIC_SITE_URL` | URL del frontend público (sitemap, SEO, canonical) |
| `NEXT_PUBLIC_PUBLIC_SITE_URL` | URL pública para enlace desde el panel |
<!-- END:docs-sync:env -->

En el frontend: `DATABASE_URL`, `DATABASE_SSL_CA`, `ANALYTICS_SECRET`, `RATE_LIMIT_SECRET` y
`NEXT_PUBLIC_SITE_URL`. En admin: `DATABASE_URL`, `AUTH_SECRET`,
`DATABASE_SSL_CA`, `RATE_LIMIT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, y
`NEXT_PUBLIC_PUBLIC_SITE_URL`.

`DATABASE_URL` solo debe usarse del lado servidor; verificar accesos mínimos
y mantener RLS activa en todas las tablas. Jamás exponer password de PG,
`DATABASE_URL` o credenciales de admin como `NEXT_PUBLIC_*`.

### Conexión Supabase en producción (Vercel)

Configuración verificada en producción (2026-11-07) para ambos proyectos:

```
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-1-<region>.pooler.supabase.com:5432/postgres
```

- **Session pooler (puerto 5432)**: funciona; la web y el panel están en línea así.
- **Transaction pooler (puerto 6543)**: rompe `pg` en Vercel — las páginas
  cuelgan y el panel responde 500. No usarlo en `DATABASE_URL`.
- **Host directo `db.<project-ref>.supabase.co`**: solo DNS IPv6; Vercel no
  lo alcanza. Usable únicamente para `drizzle-kit migrate` desde una red IPv6.
- `DATABASE_MIGRATION_URL`: la misma URL de Session pooler funciona para
  migraciones si no hay acceso IPv6.

## Migración inicial y verificación

1. Crear bases de preview y producción independientes en Supabase (autorizar
   la conexión de la integración cuando esté disponible).
2. **Aplicar el esquema PostgreSQL primero** con `pnpm exec drizzle-kit migrate`
   bajo una conexión DDL controlada; antes de migraciones futuras validar el
   snapshot inicial de Drizzle Kit. No ejecutar migraciones desde páginas.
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

El lockfile y los snapshots se regeneraron y las dos apps compilan. Los proyectos
Supabase son `pegm-production` y `pegm-preview`; cada app utiliza un rol propio
sin DDL. El CA público se configura en `DATABASE_SSL_CA` y se verifican certificado
y hostname. El panel conserva Vercel Authentication además del login propio.
Los historiales Supabase y Drizzle están sincronizados con los hashes aplicados;
no reaplicar manualmente las migraciones iniciales.
Ver [migración](docs/migracion-supabase.md) y
[arquitectura web/admin](docs/arquitectura-web-admin.md).
