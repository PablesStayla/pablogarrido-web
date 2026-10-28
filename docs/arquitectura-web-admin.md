# Arquitectura web y admin en un repositorio

Se mantienen **dos aplicaciones Next.js independientes** sobre datos compartidos:

| Proyecto Vercel | Root Directory | Rutas |
| --- | --- | --- |
| `pablogarrido-web` | `apps/web` | `/`, `/cv`, `/proyectos`, `/laboratorio`, `/cursos`, casos y `/api/analytics` |
| `pegm-admin` | `apps/admin` | `/admin`, `/admin/login`, editores, mensajes y auditoría |

El código compartido reside en `src/components`, `src/lib` y `src/db`.
El dominio administrativo configurado es `pegm-admin.vercel.app`.
Cada aplicación compila con su propio `package.json`, `next.config.ts`,
`tsconfig.json` y directorio `src/app`. Los archivos de migración Drizzle
se reflejan en ambos directorios con control de igualdad (`pnpm check:split`);
la web pública es la única que distribuye imágenes, CV y demos.

> **Dominio solicitado:** `admin.pablogarrido.vercel.app`.
> Vercel no permite normalmente subdominios multinivel sobre `*.vercel.app`,
> salvo excepciones ligadas al nombre del equipo. `admin-pablogarrido.vercel.app`
> es una alternativa **propuesta**, aún no registrada ni verificada. Si se dispone
> de dominio propio, puede utilizarse `admin.pablogarrido.cl` (previa compra
> y configuración del dominio).

## Límites de seguridad

- `apps/web` **no incluye** rutas ni proxy del administrador, ni sus acciones
  de editar/borrar mensajes. Puede recibir mensajes y registrar analítica
  consentida.
- `apps/admin` **no incluye** rutas públicas, ni el formulario de contacto;
  requiere sesiones válidas, comprobadas en proxy y en páginas/acciones.
- Solo la aplicación admin realiza la **semilla de usuarios y contenido**
  inicial (`PEGM_APP=admin`). La web consulta la misma BD Supabase PostgreSQL con
  una identidad de acceso de mínimos privilegios si el proveedor lo permite.
- El root `/` del dominio administrativo redirige a `/admin`.
- La sesión del panel usa cookie de host específico: no se comparte con la web.
- Los dominios privados deben conservar Deployment Protection y `robots`
  restrictivo. No configurar credenciales del admin en la web.
- Ambos despliegues deben apuntar al **mismo entorno de BD** (preview aislado
  de producción); no utilizar SQLite local en Vercel.

## Desarrollo y verificación

```bash
pnpm install --frozen-lockfile
pnpm dev                   # web en localhost:3000
pnpm dev:admin             # panel en localhost:3001 (otro terminal)
pnpm check:split
pnpm run type-check
pnpm run build
pnpm test:e2e              # web :3100 y admin :3101, PostgreSQL local de pruebas compartido
```

**Pendiente antes de publicar:** CI y build verificables, entorno Supabase PostgreSQL de
preview con backups, pruebas de login y flujos cruzados, revisión manual de
front y panel. Las rutas públicas editables usan `revalidate = 0` para leer datos actuales del
CMS, evitando servir caché obsoleta de otro despliegue. La invalidación
firmada entre servicios podría permitir cachear de nuevo en el futuro; hoy
priorizamos la consistencia, evaluando el costo de consultas por solicitud.

Esta arquitectura permite desplegar cada frontend de forma autónoma; no
implica que los dos procesos tengan redes o DB independientes.
