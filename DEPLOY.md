# Despliegue PEGM — Supabase PostgreSQL + dos proyectos Vercel

**Estado (7-11-2026):** web y panel en producción sobre Supabase PostgreSQL con
credenciales rotadas; la vista previa se eliminó en la rotación. El proyecto admin
se renombró a `pablogarrido-admin` (aliases: `pablogarrido-admin.vercel.app`,
heredado `pegm-admin.vercel.app`); la web sigue en `pablogarrido.vercel.app`.
Las variables compartidas `POSTGRES_*` se eliminaron del equipo (cada proyecto tiene
su propia `DATABASE_URL`). CI en Node 24 con auditoría de producción como puerta (nivel alto) y cobertura v8.
Sesiones del panel invalidadas una vez por el renombrado a `__Host-pk_session`.
Pendientes de activación (responsable): `ADMIN_TOTP_SECRET` (MFA manual), secrets de
GitHub para el backup (`PRODUCTION_DATABASE_URL`, `BACKUP_ENCRYPTION_KEY`); la purga
por cron empieza a correr con el próximo deploy que incluya `apps/admin/vercel.json`
(`CRON_SECRET` ya configurado el 2026-11-07).

**Estado anterior (28-10-2026, histórico):** web y panel publicados como proyectos
independientes.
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
| `pablogarrido-admin` | `apps/admin` | [pablogarrido-admin.vercel.app](https://pablogarrido-admin.vercel.app) (también [pegm-admin.vercel.app](https://pegm-admin.vercel.app)) |

Ambos proyectos leen la BD **de producción** de Supabase. No existe un entorno de
vista previa activo; si se recrea, debe apuntar a una base Supabase aislada.
**No vincular jamás preview a producción.** El panel se mantiene privado.

## Entorno (variables solo en los proyectos correspondientes)

<!-- BEGIN:docs-sync:env -->
| Variable | Detalle |
|---|---|
| `ADMIN_EMAIL` | Correo administrador inicial; solo el proyecto admin |
| `ADMIN_PASSWORD` | Contraseña administrador inicial; solo el proyecto admin |
| `ADMIN_TOTP_SECRET` | Secreto TOTP del segundo factor del panel (opcional; `pnpm totp:generate` lo genera) |
| `AI_SUGGEST_API_KEY` | Clave del proveedor para el asistente editorial «Mejora IA» (opcional; sin ella, reutiliza LLM_API_KEY; solo admin) |
| `AI_SUGGEST_BASE_URL` | Base URL OpenAI-compatible solo para Mejora IA (opcional; p. ej. https://integrate.api.nvidia.com/v1 de NVIDIA NIM) |
| `AI_SUGGEST_MODEL` | Modelo instruct para Mejora IA (opcional; p. ej. meta/llama-3.3-70b-instruct; por defecto LLM_MODEL o gemini-3.5-flash) |
| `AUTH_SECRET` | Secreto para firmar sesiones del admin; obligatorio en producción |
| `CACHE_REVALIDATE_SECRET` | Secreto HMAC compartido admin↔web para POST /api/revalidate (opcional; sin él el web respeta su TTL de 300 s) |
| `CONTACT_RATE_LIMIT_PER_HOUR` | Límite por hora de mensajes del formulario de contacto por IP (opcional; entero ≥ 1, defecto 5) |
| `CRON_SECRET` | Bearer que Vercel Cron usa para la purga diaria de analítica |
| `DATABASE_MIGRATION_URL` | Conexión privilegiada exclusiva para migraciones DDL |
| `DATABASE_SSL_CA` | Certificado CA PEM para verificar TLS de Supabase (público, solo servidor) |
| `DATABASE_URL` | URL privada PostgreSQL de Supabase (solo servidor Node.js) |
| `GOOGLE_SITE_VERIFICATION` | Token de verificación de Google Search Console (opcional; solo web; emite la meta google-site-verification) |
| `LLM_API_KEY` | Clave del proveedor OpenAI-compatible para el asistente IA (opcional; sin ella el asistente usa recuperación local) |
| `LLM_BASE_URL` | Base URL OpenAI-compatible (opcional; por defecto el endpoint OpenAI-compatible de Gemini; admite OpenAI/Groq) |
| `LLM_EMBEDDING_MODEL` | Modelo de embeddings para el RAG del asistente (opcional; por defecto gemini-embedding-001) |
| `LLM_MODEL` | Modelo para el asistente IA (opcional; por defecto gemini-3.5-flash) |
| `MP_ACCESS_TOKEN` | Token de acceso de Mercado Pago para Checkout Pro (opcional; sin él la compra en línea queda desactivada) |
| `MP_API_BASE` | Base URL de la API de Mercado Pago (opcional; por defecto https://api.mercadopago.com; útil en pruebas) |
| `MP_SANDBOX` | Redirige el checkout de Mercado Pago a sandbox_init_point con 1 o true (opcional; solo credenciales de prueba, vacío en producción) |
| `MP_WEBHOOK_SECRET` | Clave secreta del webhook de Mercado Pago (opcional; sin ella el webhook responde 503 y las compras quedan pendientes) |
| `NEXT_PUBLIC_PUBLIC_SITE_URL` | URL pública para enlace desde el panel |
| `NEXT_PUBLIC_SENTRY_DSN` | DSN público de Sentry (opcional). Sin él el SDK no se inicializa y el build no sube sourcemaps |
| `NEXT_PUBLIC_SITE_URL` | URL del frontend público (sitemap, SEO, canonical) |
| `RATE_LIMIT_SECRET` | Clave HMAC para rate-limit público; nunca publicar |
| `SENTRY_AUTH_TOKEN` | Token sólo-build para subir sourcemaps (opcional; con SENTRY_ORG y SENTRY_PROJECT) |
| `SENTRY_ORG` | Slug de la organización Sentry (opcional; activa subida de sourcemaps junto a las otras dos) |
| `SENTRY_PROJECT` | Slug del proyecto Sentry (opcional; como SENTRY_ORG) |
| `UPSTASH_REDIS_REST_TOKEN` | Token REST de Upstash Redis (opcional; par de UPSTASH_REDIS_REST_URL) |
| `UPSTASH_REDIS_REST_URL` | Base REST de Upstash Redis para rate-limit externo (opcional; sin ella se usa Postgres) |
| `WEB_ORIGIN` | URL pública del sitio que el panel avisa al invalidar caché (opcional; solo admin) |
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

## MFA del panel (TOTP, opcional)

1. Generar el secreto: `pnpm totp:generate` — imprime el secreto base32 y la URI
   `otpauth://` (issuer `pablogarrido.cl`).
2. Crear la variable `ADMIN_TOTP_SECRET` (el valor base32) en el proyecto admin
   (producción) y redeployar.
3. Escanear la URI en la app autenticadora (Google Authenticator, 2FAS, 1Password…).
4. Desde ese deploy, el login exige además el código de 6 dígitos (ventana TOTP ±1).
   Sin la variable, el campo no aparece y el login es solo contraseña.
5. Para desactivar: eliminar `ADMIN_TOTP_SECRET` y redeployar.

Nota: la unidad TOTP está cubierta por tests (vectores RFC 6238); la verificación
interactiva real en producción aún no se ha ejercido — confirmarla con el propietario.

## Purga de analítica (Vercel Cron)

`apps/admin/vercel.json` define un cron diario (`17 6 * * *`) sobre
`/api/cron/purge-analytics`. La ruta exige `Authorization: Bearer <CRON_SECRET>`
(comparación en tiempo constante: `503` si la variable no está configurada, `401` si
falta o no coincide) y borra los `analytics_events` con más de 90 días.
`CRON_SECRET` existe en el proyecto admin (producción, sensible) desde 2026-11-07;
la purga corre desde el primer deploy que incluye el archivo. La constante de
retención vive en `src/lib/purge-analytics.ts` y tiene tests de integración en CI.

## Monitoreo y salud

- `GET https://<web>/api/health`: `200 {"ok":true}` con BD disponible;
  `503 {"ok":false,"db":"down"}` en caso contrario (sin detalles del error).
- `instrumentation.ts` (ambas apps): errores de petición como líneas JSON en Vercel
  Runtime Logs (`level`, `msg`, `err`, `digest`, `method`, `path`, `route`), sin
  cabeceras ni cuerpos.
- `.github/workflows/uptime.yml`: cada 15 min sondea `/api/health` (espera
  `"ok":true`) y la portada (busca «Garrido»); un fallo pone el check en rojo.
- Verificación post-deploy: `node scripts/verify-deploy.mjs https://tu-dominio.cl`.

## Invalidación de caché admin → web (webhook firmado)

El sitio cachea las lecturas públicas con `unstable_cache` (tags `settings`, `projects`, `experience`, `education`, `certifications`, `skills`, `languages`, `courses`) y TTL de seguridad de 300 s. Antes, editar en el panel no invalidaba el sitio (`updateTag` del admin solo alcanza su propio Data Cache). Desde este cambio:

- `apps/web/src/app/api/revalidate/route.ts` — `POST /api/revalidate`, recibe `{ "tags": [...] }` firmado con `x-revalidate-signature` (HMAC-SHA256 hex del cuerpo crudo). Sin `CACHE_REVALIDATE_SECRET` → 503; firma inválida → 401; ninguna etiqueta conocida → 400. Expone solo `revalidateTag` de etiquetas de contenido público (allowlist).
- Tras cada mutación del panel (`src/lib/actions/`), `updateTagsWithWebhook(...)` actualiza el tag local **y** llama al webhook (4 s de timeout, best-effort: si falla, el web se autocorrige con su TTL de 300 s; el error queda en logs JSON).
- Configuración (mismos valores en **ambos** proyectos Vercel; `WEB_ORIGIN` solo en admin):

  ```bash
  openssl rand -base64 32   # pegarlo en ambos
  # web:   CACHE_REVALIDATE_SECRET=<valor>
  # admin: CACHE_REVALIDATE_SECRET=<valor>  WEB_ORIGIN=https://pablogarrido.vercel.app
  ```

- Sin estas variables, todo funciona como antes (TTL 300 s). El webhook **no es autenticación**: solo gatilla expiración de caché pública; no filtra datos ni ejecuta writes.

## Venta de cursos y plantillas (Mercado Pago Checkout Pro)

- Migración: `drizzle/0008_carrito_compras.sql` crea `purchases`, `purchase_items` y `payment_events` (RLS + grants para `pegm_web`/`pegm_admin`).
- Configuración en **web**: `MP_ACCESS_TOKEN` (credencial de producción o prueba) y `MP_WEBHOOK_SECRET` (clave secreta del webhook). Sin la primera, el carrito avisa que el pago no está configurado; sin la segunda, `POST /api/mp/webhook` responde 503 y las compras quedan pendientes.
- **Sandbox**: con credenciales de prueba hay que definir `MP_SANDBOX=1` en el proyecto web; el checkout redirige a `sandbox_init_point` en vez de `init_point`. La API devuelve ambos URLs con cualquier credencial, así que el modo no se infiere de la respuesta: en producción `MP_SANDBOX` debe quedar vacío (o `0`). Para probar el webhook en local hace falta un túnel público y `NEXT_PUBLIC_SITE_URL` apuntando a él, porque Mercado Pago no alcanza `localhost`.
- En el panel de Mercado Pago → Webhooks: URL `https://<tu-dominio>/api/mp/webhook`, evento **Pagos**. La firma `x-signature` se valida con HMAC-SHA256 y ventana anti-replay de 5 minutos; el estado del pago siempre se consulta a la API, nunca se confía en el cuerpo de la notificación.
- Los precios se recalculan en el servidor desde la base de datos; el navegador solo envía `{ type, id }`. La compra se confirma de forma idempotente y las pendientes se pueden reintentar desde `/admin/ventas`.

## Rate-limit con Upstash Redis (opcional, enterprise)

`src/lib/rate-limit.ts` opera con ventanas fijas. Con `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` definidas, el conteo vive en Upstash (INCR + EXPIRE NX atómicos, buckets `rl:{clave}:{ventana}` con TTL, externo a Postgres); sin ellas —o si Upstash falla en caliente, con warning — cae a la tabla `rate_limits` de PostgreSQL (comportamiento actual, fail-open en el llamador). Afecta a login, contacto, asistente y feedback. Las claves siguen siendo HMAC-SHA256 (nunca IPs/correos en claro).

```bash
# Upstash → Redis → REST API: copiar URL y token (nunca NEXT_PUBLIC_)
UPSTASH_REDIS_REST_URL=...   # en web y admin
UPSTASH_REDIS_REST_TOKEN=... # en web y admin
```

Los buckets se autolimpian (TTL). `resetRateLimit` (tras login exitoso) limpia Postgres y además hace SCAN+DEL de los buckets del ámbito (best-effort).

## FK real lessons → courses

La migración `drizzle/0004_lessons_course_fk.sql` añade `lessons.course_id → courses.id ON DELETE CASCADE` (hoy la tabla va sin FK). Aplicar en producción con el rol de migración:

```bash
DATABASE_MIGRATION_URL=postgresql://... corepack pnpm exec drizzle-kit migrate
# o: psql "$DATABASE_MIGRATION_URL" -f drizzle/0004_lessons_course_fk.sql
```

Verificado hoy contra producción (solo lectura): **0 lecciones huérfanas** (2 lecciones, 2 cursos), por lo que la restricción no rompería nada. El borrado de un curso en el panel elimina sus lecciones en cascada. Los fixtures de test (`src/lib/test-db.ts`) aplican 0000 + 0004 + 0005.

## Mejora IA (asistente editorial, opcional)

`/admin/sugerencias` implementa el bucle **"la IA propone → tú apruebas"** sobre
el contenido publicado (settings, proyectos, cursos, plantillas, experiencia,
formación, certificaciones, habilidades e idiomas). La IA **solo escribe filas
`pending`** en la tabla `ai_suggestions`; el contenido publicado lo toca
únicamente el botón «Aplicar y publicar», con:

- **Whitelist** de campos editables (`src/lib/assistant/suggest.ts`,
  `ALLOWED_TARGETS`): nada de precios, emails, contraseñas ni ficheros.
- **Anti-deriva** al aplicar: si el campo cambió desde que se generó la
  propuesta, se marca `stale` y NO se sobreescribe a ciegas.
- **Auditoría** de generaciones/aplicaciones/descartes (`ai.suggestions_*`) e
  invalidación de caché pública vía el webhook del panel.

### Migración

Requiere `drizzle/0005_ai_suggestions.sql` (`corepack pnpm exec drizzle-kit migrate`
o `psql "$DATABASE_MIGRATION_URL" -f drizzle/0005_ai_suggestions.sql`). Antes de
aplicarla el panel **no se rompe**: badge "Mejora IA" oculto y la página muestra
un aviso accionable (las acciones responden con error controlado, no 500).

### Configuración del proveedor (proyecto admin)

Dos opciones (si defines ambas, gana `AI_SUGGEST_*`):

1. **Reutiliza el asistente del chat/RAG**: `LLM_API_KEY` (default Gemini 2.5
   Flash; el proveedor se cambia con `LLM_BASE_URL`/`LLM_MODEL`).
2. **Proveedor independiente solo para Mejora IA** — recomendado para no
   acoplar la editorial al RAG. Con NVIDIA NIM (API gratis con cuota, claves
   `nvapi-…` en build.nvidia.com):

   ```
   AI_SUGGEST_API_KEY=nvapi-…
   AI_SUGGEST_BASE_URL=https://integrate.api.nvidia.com/v1
   AI_SUGGEST_MODEL=<modelo instruct del catálogo, p. ej. meta/llama-3.3-70b-instruct>
   ```

Sin ninguna clave: la página avisa, el cron responde 503 y no se toca nada.

### Operación

- Cron semanal `ai-suggestions` (lunes 07:07 UTC, `apps/admin/vercel.json`).
  Forzar manualmente:

  ```bash
  curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
    https://pablogarrido-admin.vercel.app/api/cron/ai-suggestions
  ```

- Coste esperado: despreciable (una corrida semanal + botón manual; ~12
  propuestas como máximo; timeout 45 s). Revisa las pendientes y aplica solo
  lo que publicarías manualmente.
- Verificación local sin BD: `pnpm test` (los unitarios del núcleo viven en
  `src/lib/assistant/suggest.test.ts`); el ciclo completo (generar → aplicar →
  deriva) se prueba contra Postgres en `src/lib/ai-suggestions.db.test.ts`
  (requiere `TEST_DATABASE_URL`).

## Google Search Console (indexación)

El sitio público ya expone `sitemap.xml` y `robots.txt`; solo falta demostrar
la propiedad. Como `pablogarrido.vercel.app` es un subdominio de Vercel, la
verificación por DNS no es posible: se usa la etiqueta HTML.

1. En [Search Console](https://search.google.com/search-console) → **Añadir
   propiedad** → **Prefijo de la URL** → `https://pablogarrido.vercel.app/`.
2. Método **Etiqueta HTML**: copiar solo el valor de `content="…"`.
3. En Vercel, proyecto **web** (no admin) → Production → variable
   `GOOGLE_SITE_VERIFICATION` con ese valor → **Redeploy**.
4. Comprobar que la etiqueta aparece en el `<head>` de la portada y pulsar
   **Verificar** en Search Console.
5. **Sitemaps** → enviar `sitemap.xml`; en **Inspección de URLs**, pedir la
   indexación de `/`, `/proyectos` y `/cv`.

Sin la variable (o con un valor mal pegado) no se emite ninguna etiqueta. El
token no es secreto, pero vive en Vercel para poder rotarlo sin tocar código.
No borrar la variable después de verificar: Google la revisa periódicamente.

## Lighthouse CI (rendimiento y calidad)

`.github/workflows/lighthouse.yml` corre cada lunes 07:23 UTC (y bajo demanda):
autoría de producción `pablogarrido.vercel.app` (`/`, `/proyectos`, `/cursos`)
con Lighthouse CI y publicación del informe como artefacto del run + enlace
temporal público. Es una **guardia post-despliegue**: los umbrales viven en
`.github/lighthouserc.json` (mediana de 3 corridas; rendimiento ≥ 0,85 y
accesibilidad, buenas prácticas y SEO ≥ 0,95, todos como `error`). Si una
categoría cae, el workflow falla y GitHub notifica. No bloquea PRs ni
despliegues porque audita producción, no la rama.

> Estado medido (run 46502147370, 2026-11-30, móvil, mediana de 3): `/` 94,
> `/proyectos` 92, `/cursos` 96 de rendimiento; a11y, buenas prácticas y SEO en
> 100 en todas, así que la guardia queda en verde.
>
> La **primera corrida de cada job** sale peor (~67, TBT ~2 s) por el arranque del
> Chrome del runner, no por el sitio: el servidor responde en 0 ms, el runner
> registra su menor índice de CPU en esa corrida y todo el hilo principal se
> enlentece por igual, incluidos el parseo de HTML y los estilos. Le toca a `/`
> solo por ser la primera URL. Por eso se usa la mediana: no volver a una sola
> corrida ni optimizar la portada por ese número.


## Backups de la base de datos

`.github/workflows/backup.yml` (lunes 05:17 UTC):

1. `pg_dump -Fc` de producción (con `PRODUCTION_DATABASE_URL`; Session pooler :5432
   con `?sslmode=require`).
2. Cifra el volcado con AES-256-CBC + pbkdf2 (`openssl`, `-md sha256`, 100.000
   iteraciones, clave `BACKUP_ENCRYPTION_KEY`).
3. **Encrypt-then-MAC**: firma el ciphertext con HMAC-SHA256 y guarda la firma en
   `pegm-<fecha>.dump.enc.sha256` (hex, sobre el fichero cifrado; sin nombre de
   fichero ni etiqueta). Clave `BACKUP_MAC_KEY` si existe, o `BACKUP_ENCRYPTION_KEY`
   si no. AES-256-CBC por sí solo no garantiza integridad; el MAC la garantiza.
4. Sube `pegm-<fecha>.dump.enc` **y** `pegm-<fecha>.dump.enc.sha256` como artefacto
   de GitHub Actions (retención 30 días).

El responsable debe crear una sola vez los secrets:

```bash
gh secret set PRODUCTION_DATABASE_URL --repo PablesStayla/pablogarrido-web
gh secret set BACKUP_ENCRYPTION_KEY --repo PablesStayla/pablogarrido-web  # openssl rand -base64 32
# opcional (recomendado si quieres separar claves):
gh secret set BACKUP_MAC_KEY --repo PablesStayla/pablogarrido-web          # openssl rand -base64 32
```

Sin los secretos base el workflow no vuelca nada y lo declara en el log. Los artefactos
caducan a los 30 días: para retención larga, descargar y custodiar el par
`.dump.enc` + `.dump.enc.sha256` (siguen cifrados) en almacenamiento propio. **No es recuperación puntual en el tiempo
(PITR)**: es un volcado restaurable; Supabase PITR exige plan superior.

### Restaurar

**Verificar el MAC siempre, antes de descifrar.** Si la firma no coincide, el
volcado está corrupto o manipulado: descartarlo y tomar el del lunes anterior.

```bash
unset PGPASSWORD
# 1) verificar integridad (falla => no continuar)
mac_key="${BACKUP_MAC_KEY:-$BACKUP_ENCRYPTION_KEY}"
test "$(openssl dgst -sha256 -hmac "$mac_key" < pegm-YYYY-MM-DD.dump.enc | sed 's/.*= //')" = "$(cat pegm-YYYY-MM-DD.dump.enc.sha256)" \
  && echo "MAC OK" || { echo "MAC NO COINCIDE — abortar"; exit 1; }
# 2) descifrar
openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -md sha256 -pass env:BACKUP_ENCRYPTION_KEY \
  -in pegm-YYYY-MM-DD.dump.enc -out pegm.dump
# 3) restaurar
pg_restore --no-owner --no-privileges --dbname "$DATABASE_URL_DESTINO" pegm.dump
```

Artefactos anteriores a 2026-11 no llevan `.sha256` (eran AES-256-CBC sin firmar):
descifrarlos directamente con `openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -pass env:BACKUP_ENCRYPTION_KEY`, comprobando a ojo el tamaño/salida del `pg_restore --list`.

Probar siempre la restauración sobre una base vaciada de ensayo antes de tocar
cualquier entorno real, y verificar conteos de filas (`analytics_events`, `projects`,
`courses`…) después de restaurar.

## Asistente IA (RAG): activación manual

El asistente funciona sin ninguno de estos pasos (responde con el brief compacto +
recuperación local). Para activar respuestas del LLM ancladas al contenido del sitio,
con citas de ruta:

1. **Aplica la migración 0002** (`assistant_chunks` + `double precision[]`, RLS y
   grants para los roles `pegm_web`/`pegm_admin`):

   ```bash
   DATABASE_MIGRATION_URL=postgresql://… pnpm exec drizzle-kit migrate
   ```

   Verificado en generación offline: `drizzle/0002_assistant_rag_chunks.sql`.
2. **Ingiere el corpus** (una vez, y tras cambiar el contenido del sitio):

   ```bash
   DATABASE_URL=postgresql://… pnpm ingest:assistant
   ```

   - Idempotente: borra y reinserta todos los chunks en una transacción.
   - Requiere `LLM_API_KEY` (las mismas de producción); sin ella el comando falla
     con instrucciones, y la web sigue funcionando sin RAG.
   - La web **solo lee** `assistant_chunks` (política `pegm_web_read_assistant_chunks`).
3. Con `LLM_API_KEY` + tabla poblada, `/api/assistant` compone un brief con el
   contexto recuperado (coseno en memoria, top-4, umbral 0.2) y cita las rutas
   (`Fuentes: /cv, /proyectos`) en la respuesta.

Sin estos pasos, o si falla cualquier parte del RAG, el asistente responde igual:
primero LLM solo con brief; si no hay clave o el LLM falla, recuperación local.

### Antes de aplicar 0003 (índice único `assistant_chunks`)

`drizzle/0003_assistant_chunks_kind_locator_title_idx.sql` hace
`DROP INDEX assistant_chunks_kind_locator_idx` y luego
`CREATE UNIQUE INDEX … (kind,locator,title)`. Drizzle Kit aplica sentencia por
sentencia **sin transacción global**: si existen filas duplicadas, el `CREATE`
fallará después de que el `DROP` ya se haya ejecutado y la tabla se quedaría
sin índice. Preflight obligatorio contra producción:

```sql
SELECT kind, locator, title, count(*)
FROM assistant_chunks
GROUP BY 1, 2, 3
HAVING count(*) > 1;
```

- **Sin filas** → aplicar con `DATABASE_MIGRATION_URL=postgresql://… pnpm exec drizzle-kit migrate`.
- **Con duplicados** → deduplicar primero (conservar el más reciente con
  `max(id)`), verificar de nuevo el preflight y solo entonces migrar.

### Reingesta automática del corpus (cron del panel admin)

Además del comando manual, el panel admin reingasta el corpus **a diario**
(06:37 UTC, `apps/admin/vercel.json`) vía `/api/cron/reindex-assistant`:

- Lee **lo publicado en la BD**: `settings`, experiencia, educación, proyectos,
  skills, idiomas, certificaciones y cursos/plantillas `published` (merge por
  slug con las semillas: un draft con el mismo slug oculta la semilla; las
  semillas publicadas ausentes de la BD se conservan como catálogo).
- Fallback por sección a las semillas estáticas si la tabla está vacía
  (mismo criterio que el sitio público).
- Requiere en el proyecto **admin** de Vercel: `CRON_SECRET` (obligatorio),
  `LLM_API_KEY` y `DATABASE_URL` (ya existente), y opcionalmente
  `LLM_BASE_URL`/`LLM_EMBEDDING_MODEL`. Sin `LLM_API_KEY` responde 503 con
  instrucciones y no toca nada.
- Mismo patrón que `/api/cron/purge-analytics`: Bearer comparado en tiempo
  constante; el proxy del panel no cubre `/api`, la defensa es el secreto.
- Forzar una reingesta manual:

  ```bash
  curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
    https://pablogarrido-admin.vercel.app/api/cron/reindex-assistant
  ```

- Si tu plan de Vercel limita los cron (granulosidad diaria), ajusta el
  horario en `apps/admin/vercel.json`; no es necesario sincronizarlo con el
  cron de purga.
- La alternativa manual equivalente sigue siendo `pnpm ingest:assistant`
  (desde 2026-11-10 usa la BD por defecto; `--static` reproduce el modo anterior).

## Sentry (opcional)

> 2026-11-07: esta sección revierte la decisión del 16-10-2026 ("Sentry: no,
> coste $0 bastaba") — revertida por petición explícita. Sigue sin coste hasta
> instalar el DSN.

El SDK es **inerte sin `NEXT_PUBLIC_SENTRY_DSN`**: no se inicializa, el build
no sube sourcemaps y el sitio sigue con sus logs estructurados (Vercel Runtime
Logs). Para activarlo:

1. **Crea un proyecto Next.js en sentry.io** (region EU o US).
2. **Copia el DSN a Vercel → Production → `NEXT_PUBLIC_SENTRY_DSN`**. Es público
   por diseño; lo comparten el navegador y el servidor. No hace falta tocar
   Preview.
3. (Opcional, stack traces legibles) **`SENTRY_AUTH_TOKEN` + `SENTRY_ORG` +
   `SENTRY_PROJECT`** en el entorno de build (Production). Con las TRES, el
   build sube sourcemaps; con cualquiera ausente, la subida se omite (nunca
   falla; el `errorHandler` solo avisa por consola).
4. **CSP sin cambios**: el browser envía los sobres a `/monitoring` (túnel seguro
   same-origin en `apps/web/src/app/monitoring/route.ts` que valida origen, límite
   de 512 KB y coincidencia exacta de host/proyecto/clave contra
   `NEXT_PUBLIC_SENTRY_DSN`) — no se abre `connect-src`.
5. Verificación tras el deploy: en Sentry → Issues deben llegar los errores de
   servidor y los breadcrumbs de `module=assistant.rag`/`assistant.llm`; los
   votos 👍/👎 del asistente llegan como eventos `assistant_feedback`
   (sin contenido de conversación).
6. **Privacidad (postura actual, sin texto libre)**: el feedback solo transporta
   `rating` + `mode` + `sources` (rutas públicas) + ruta/locale. En los configs
   del SDK, `dataCollection` desactiva explícitamente `userInfo`, cookies,
   headers, cuerpos HTTP, query strings, datos de query BD y entradas/salidas
   AI; `/api/assistant/feedback` no acepta texto libre en absoluto
   (`src/lib/assistant/feedback.ts`).
7. **Rollback**: elimina `NEXT_PUBLIC_SENTRY_DSN` de Vercel y redeploy → el SDK
   vuelve a ser inerte; no hay datos que limpiar.
8. **Panel admin (solo servidor)**: el proyecto Vercel del admin también lee
   `NEXT_PUBLIC_SENTRY_DSN` (`apps/admin/src/instrumentation.ts` +
   `sentry.server.config.ts`). Captura errores de server actions, rutas y render;
   no hay SDK en el navegador ni túnel `/monitoring`, y la CSP no cambia. Se
   recomienda un proyecto Sentry distinto al de la web para separar el ruido.
   Mismo saneamiento de PII y mismo rollback.

El corpus del asistente sigue necesitando la sección anterior («Asistente IA
(RAG): activación manual»): aplicar la migración 0002 + `pnpm ingest:assistant`.

## SLO y respuesta ante incidentes

- **SLO (mensual, producción)**: 99.5 % de disponibilidad (error budget ≈ 3.6 h/mes).
  "Caído" = `/api/health` ≠ 200 o la portada sin contenido relevante.
- **Regla del budget**: si antes del día 20 ya se quemó > 50 % del presupuesto del mes,
  se congelan features y solo entran correcciones (lo único que corre en prod es
  lo que pasó guards+build+e2e).
- **Alerta rápida**: el workflow «Uptime producción» (cada 15 min) falla → GitHub
  notifica por correo al último lanzador. Para SMS/teléfono: Better Stack gratuito
  contra `https://pablogarrido.vercel.app/api/health`.
- **Triage mínimo**:
  1. `/api/health` 503 → mirar pooler de Supabase (Saturación primero, luego credenciales).
  2. 200 pero contenido viejo → caché del CDN de Vercel; redeploy manual si persiste > 10 min.
  3. Asistente "mudo" → no es caído: cae a recuperación local; solo si falla `/api/assistant` entero hay incidente.
- **Rollback**: git revert en main → Vercel redesplegando solo; CI vuelve a validar merge.
- **Restauración ensayada** (meta: trimestral): aplicar la secuencia de «Restaurar»
  sobre una base vacía y verificar conteos. Sin un ensayo anotado, el RPO real es desconocido.
- **Carga nocturna**: el workflow «Carga del asistente» falla si p95 > 1500 ms o errores
  > 1 % sobre el asistente con postgres efímero (sin tocar prod): es la alarma de latencia
  antes de que un deploy malo llegue a cron de 15 min.

## ADRs y runbooks (2026-11-11)

- [ADR 0003 — Mejora IA: IA propone, humano aprueba](docs/adr/0003-mejora-ia-ia-propone-humano-aprueba.md)
- [ADR 0004 — Migraciones DDL vía Supabase (post-#68)](docs/adr/0004-migraciones-via-supabase.md)
- [Runbook — Restore de BD](docs/runbooks/restore.md) · [Rollback Vercel](docs/runbooks/rollback.md) · [Rotación de claves](docs/runbooks/rotacion-claves.md) · [Respuesta a incidentes](docs/runbooks/incidente.md)
- [Plan enterprise Sprint 1](docs/enterprise-elevation-plan.md) (con estado de verificación por área)
