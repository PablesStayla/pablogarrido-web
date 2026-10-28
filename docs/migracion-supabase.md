# Migración PEGM: SQLite/libSQL → Supabase PostgreSQL

**Estado:** rama `feature/supabase-postgres-20261028`. Migración de código
propuesta; **NO** aplicada a ninguna base real. El PR padre de separación
web/admin todavía está en borrador.

## 1. Qué se conserva y qué cambia

- Se conservan **dos apps Next.js**: `apps/web` y `apps/admin`, Drizzle ORM,
  los formularios, acciones y el sistema de sesión administrativa con JWT.
- Las **15 tablas** pasan de `sqliteTable` a `pgTable`.
- `tags` y `highlights` son `jsonb`, `featured` y `read` son booleanos,
  las fechas editoriales son `timestamptz`; las marcas de analítica y
  ventanas de rate-limit conservan milisegundos como `bigint`.
- Solo el admin realiza semilla inicial. El frontend consume datos y acepta
  mensajes públicos bajo rate limiting. **No** se crea un usuario Supabase
  Auth: el login sigue siendo administrado por la aplicación Next.js.
- Los SQL originales SQLite se archivaron en `legacy/sqlite/drizzle/`.
  El contenido de una BD SQLite en funcionamiento **no** fue exportado.

## 2. Preparar dos proyectos Supabase

Crear `pegm-preview` y `pegm-production`, con contraseñas **distintas**.
Conectar cada Vercel web/admin al mismo proyecto Supabase del ambiente.
Las previews nunca deben apuntar a producción. Mantener respaldos y
conexiones seguras.

Usar PostgreSQL vía cadena de conexión **solo desde el servidor**. Para
funciones efímeras en Vercel elegir un pooler compatible; `pg` usa una
conexión como máximo por instancia. Para ejecutar migraciones, usar URL
de sesión o conexión directa con permisos DDL. Configurar claves
solo en Settings → Environment Variables de Vercel, nunca en Git.

Recomendado: desactivar la Data API de Supabase si no se utiliza. De todos
modos la migración habilita RLS en todas las tablas sin políticas para
`anon`/`authenticated`. **RLS no limita por sí solo al dueño de las
tablas ni a las conexiones privilegiadas**; usar roles SQL con permisos
mínimos para cada app antes de producción.

## 3. Antes de cualquier instalación

La sesión en que se escribió esta rama no pudo descargar dependencias,
de modo que **el `pnpm-lock.yaml` aún no refleja `pg` ni `@types/pg`**.
No fusionar ni desplegar hasta regenerarlo y revisar los cambios:

```bash
corepack enable
pnpm install --lockfile-only
pnpm install --frozen-lockfile
```

La migración SQL inicial `drizzle/0000_supabase_postgres.sql` y su
`meta/_journal.json` fueron preparados manualmente, pero **aún falta
generar/validar el snapshot Drizzle Kit PostgreSQL**. Antes de añadir
migraciones futuras, reconstruir la línea base con la versión fijada
`drizzle-kit@0.31.11`, revisar SQL/diffs y no aplicar migraciones
duplicadas. No usar `drizzle-kit push` sobre producción.

## 4. Inicializar una BD PostgreSQL nueva (vacía)

En una BD de **preview** sin tablas anteriores:

```bash
# Definir DATABASE_MIGRATION_URL (o DATABASE_URL) en un entorno seguro
pnpm exec drizzle-kit migrate
```

Verificar que las 15 tablas existen, sus índices, los tipos y RLS.
`migrate` registra la migración aplicada; ejecutar DDL solo desde
un paso confiable y revisado. La web/app no migra en cada request.

Para pruebas unitarias de integración y E2E, usar PostgreSQL local
con una base desechable **llamada exactamente `pegm_e2e`**. Por ejemplo,
en un entorno de desarrollo con PostgreSQL ya disponible:

```bash
# URL de prueba LOCAL, no Supabase
export TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/pegm_e2e
pnpm test
pnpm test:e2e
```

`pnpm test:e2e` recrea el esquema `public` SOLO si el host es localhost
y el nombre de la BD es `pegm_e2e`. Nunca usar credenciales remotas allí.

## 5. Migrar datos reales SQLite (opcional)

Si existiera una base SQLite previa, hacer copia del archivo original con
el sitio detenido para consistencia. No importarla aquí en ChatGPT; el
archivo contiene registros privados, incluidos hashes de contraseña.

```bash
python3 scripts/export-sqlite.py \
  --source /ruta/privada/site.db \
  --output data/backup-pegm-privado.json

# MIGRATION_TARGET_URL debe apuntar a una base Supabase NUEVA y VACÍA
node scripts/import-sqlite-export.mjs --file data/backup-pegm-privado.json
# Simulación completa -> ROLLBACK, no guarda cambios
node scripts/import-sqlite-export.mjs --file data/backup-pegm-privado.json --apply
```

El importador detiene la operación si alguna tabla destino contiene filas,
utiliza transacción PostgreSQL, verifica el número de filas de cada tabla,
restaura IDs y reajusta secuencias solo con `--apply`. En modo simulación no
modifica secuencias, porque en PostgreSQL `setval()` no se revierte con ROLLBACK. No elimina contenido previo. Confirmar
los conteos, verificar hashes/autenticación, mensajes y publicaciones.

**Importante:** una base Supabase recién creada sin datos puede recibir
directamente la semilla del admin (sin exportar desde SQLite), después de
aplicar la migración. No iniciar el panel por primera vez antes de decidir
si se importarán datos existentes.

Los respaldos se ignoran por `.gitignore`; eliminar copias temporales y
garantizar almacenamiento privado y cifrado fuera del repositorio.

## 6. Validación y publicación

```bash
pnpm check:split
pnpm lint
pnpm docs:check
pnpm test
pnpm run type-check
pnpm run build
pnpm test:e2e
pnpm audit --prod --audit-level=high
```

Verificar también: login/logout, revocación por `session_epoch`,
mensajes/contacto, CRUD de proyectos, cursos, analítica, RLS efectiva desde
API `anon`, logs sin secretos y acceso a datos desde ambos orígenes.
Promover únicamente versiones verificadas, con backup, recuperación y
política de rollback definida.

**Bloqueos conocidos:** lockfile sin resolver, snapshots de migración
pendientes, CI/compilación E2E no verificadas, Supabase aún sin conexión
autorizada y sin credenciales de base configuradas.
