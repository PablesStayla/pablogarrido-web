# Despliegue dual — PEGM web y panel

**Estado:** propuesta de migración en PR borrador; no publicar sin CI, build,
pruebas E2E y revisión de seguridad. La aplicación pública y la privada ya
tienen directorios, configuración y rutas Next.js separados.

| Proyecto | Root Directory Vercel | Dominio objetivo |
| --- | --- | --- |
| `pablogarrido-web` | `apps/web` | `pablogarrido.vercel.app` |
| `pegm-admin` (por configurar) | `apps/admin` | `admin-pablogarrido.vercel.app` (propuesto) |

Los dos proyectos importan **el mismo repositorio Git** pero se despliegan
independientemente. La ruta `/admin` no existe en el frontend público;
el dominio del panel redirige `/` a `/admin` y protege todas sus páginas.

> **Dominio solicitado:** `admin.pablogarrido.vercel.app`.
> Vercel no permite normalmente subdominios multinivel sobre `*.vercel.app`,
> salvo excepciones ligadas al nombre del equipo. `admin-pablogarrido.vercel.app`
> es una alternativa **propuesta**, aún no registrada ni verificada. Si se dispone
> de dominio propio, puede utilizarse `admin.pablogarrido.cl` (previa compra
> y configuración del dominio).

## 1. Base de datos y secretos

Preparar dos ambientes Turso independientes: uno para **previews** y otro
para **producción**. Web y admin de *cada ambiente* apuntan al mismo
Turso; nunca reutilizar el de producción desde un preview. Realizar backup
y comprobar credenciales de conexión antes del primer deploy.

**Proyecto web** — definir únicamente:
- `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`;
- `NEXT_PUBLIC_SITE_URL=https://pablogarrido.vercel.app`.

**Proyecto admin** — definir:
- `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` del mismo ambiente;
- `AUTH_SECRET` de sesión único (generado de manera segura);
- `ADMIN_EMAIL` y `ADMIN_PASSWORD` iniciales para crear usuarios;
- `NEXT_PUBLIC_PUBLIC_SITE_URL=https://pablogarrido.vercel.app`.

El panel crea las tablas y la semilla la primera vez que utiliza la base.
Levantar y verificar admin primero, después el frontend. Evitar SQLite
local `file:` en Vercel: no proporciona persistencia adecuada.

No pegar secretos en chats, GitHub, logs, tickets o documentación.
Conservar Vercel Authentication para previews y una política de acceso
restricto en el panel.

<!-- BEGIN:docs-sync:env -->
| Variable | Detalle |
|---|---|
| `AUTH_SECRET` | Secreto para firmar sesiones del panel (`openssl rand -hex 32`); **obligatoria en producción** |
| `ADMIN_EMAIL` | Correo del administrador; solo al sembrar la DB por primera vez |
| `ADMIN_PASSWORD` | Contraseña del administrador; solo al sembrar la DB por primera vez |
| `TURSO_DATABASE_URL` | URL de Turso (`libsql://…`); sin ella se usa SQLite local (`data/site.db`) |
| `TURSO_AUTH_TOKEN` | Token de Turso (acompaña a `TURSO_DATABASE_URL`) |
| `NEXT_PUBLIC_SITE_URL` | URL pública (sitemap, canonical, JSON-LD); solo producción |
| `NEXT_PUBLIC_PUBLIC_SITE_URL` | URL pública utilizada por el panel para enlazar al portafolio |
<!-- END:docs-sync:env -->

## 2. Pruebas locales

```bash
pnpm install --frozen-lockfile
pnpm check:split
pnpm lint
pnpm docs:check
pnpm test
pnpm run type-check
pnpm run build
pnpm test:e2e
pnpm audit --prod --audit-level=high
```

`pnpm dev` sirve web en :3000 y `pnpm dev:admin` sirve panel en
:3001 (otro terminal). Los E2E levantan web :3100 + admin :3101
con SQLite aislado y configuración de pruebas.

## 3. Configurar proyectos Vercel

1. Abrir el proyecto existente `pablogarrido-web`. Seleccionar
   `PablesStayla/PEGM-web` en Git y **Root Directory = apps/web**.
2. Crear un **proyecto separado** llamado `pegm-admin`, con el mismo
   repositorio y **Root Directory = apps/admin**. No reutilizar el
   proyecto `pranakaia-admin`.
3. Configurar las variables en su ambiente correcto directamente
   en Vercel; utilizar diferentes bases Turso para preview/producción.
4. Revisar los builds y las vistas previas protegidas; verificar
   navegación, login, revocación, CRUD, formulario, persistencia, SEO y
   rendimiento real en móvil/escritorio.
5. Mantener CI y revisión aprobadas como condición para fusionar y
   activar producción.

## 4. Comprobación post-deploy

```bash
node scripts/verify-deploy.mjs https://pablogarrido.vercel.app
```

El script comprueba rutas y fuentes públicas, archivos descargables,
SEO y que `/admin` devuelve 404 en la web. Verificar el panel en su
**propio** dominio, no en la URL del frontend.

En esta migración las páginas públicas editables se renderizan por
solicitud (`revalidate = 0`). La invalidación de cache entre servicios
puede implementarse posteriormente, tras probar autenticación y
concurrencia.

Consultar también:
[arquitectura web/admin](docs/arquitectura-web-admin.md) y
[matriz de calidad](docs/calidad-integral.md).
