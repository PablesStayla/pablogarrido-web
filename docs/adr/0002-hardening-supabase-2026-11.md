# ADR 0002 — Endurecimiento post-migración: Supabase, CSP con nonce, sesiones `__Host-`, observabilidad

- **Fecha:** 2026-11-07
- **Estado:** Aceptado
- **Supersede:** [ADR 0001](./0001-mantener-next-turso.md)

## Contexto

Tras la migración a Supabase PostgreSQL (`docs/migracion-supabase.md`) y la rotación de
credenciales de 2026-11-07, el sitio tenía deuda operacional concreta: dependencias de una
CSP estática difícil de endurecer, sesión admin con nombre de cookie heredado sin el prefijo
`__Host-`, MFA inexistente, contenido público cacheado sin invalidación fina, sin endpoint
de salud ni monitoreo externo, sin respaldo automatizado de la BD y con higiene de
dependencias y docs desincronizadas. Este ADR registra las decisiones tomadas para cerrar eso.

## Decisión

1. **Supabase vía Session pooler (5432)** con `pg`; certificado CA en `DATABASE_SSL_CA` y
   verificación de certificado + hostname. El Transaction pooler (6543) rompe `pg` en
   Vercel (verificado: páginas colgadas y 500 en el panel) y el host directo solo resuelve
   IPv6 (inalcanzable desde Vercel). Roles de runtime sin DDL.
2. **CSP estricta con nonce por petición, solo en producción**, generada en `proxy.ts` de
   cada app: `default-src 'self'; script-src 'self' 'nonce-…'; style-src 'self' 'unsafe-inline';
   img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self';
   form-action 'self'; frame-ancestors 'none'`. El nonce se propaga por cabecera `x-nonce` a
   los scripts inline (tema anti-parpadeo, JSON-LD, payload RSC vía framework). Sin
   `strict-dynamic`: la política basta con nonce y mantiene la superficie mínima. La CSP
   estática desaparece de `next.config.ts` (el proxy es la única fuente); `next.config.ts`
   conserva `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` y
   **nueva `Cross-Origin-Opener-Policy: same-origin`**.
3. **Renombrar la cookie de sesión a `__Host-pk_session`** (`Secure`, `HttpOnly`,
   `SameSite=Lax`, `Path=/` sin `Domain`): el navegador la rechaza si falta `Secure` o sobra
   `Domain`. Coste aceptado una vez: **invalida las sesiones vigentes**.
4. **MFA TOTP opcional del panel**: `ADMIN_TOTP_SECRET` (base32) en el proyecto admin.
   `src/lib/totp.ts` implementa RFC 6238 (ventana ±1, HMAC-SHA1) sin dependencias; el
   login pide el código solo si la variable está configurada. `pnpm totp:generate` imprime
   el secreto y la URI `otpauth://` (issuer `pablogarrido.cl`) para escanear en el
   autenticador. El secreto no se almacena en la BD: rotarlo es cambiar la variable.
5. **Cache pública con invalidación por tags**: lecturas públicas (`getSettings`,
   proyectos, experiencia, cursos) usan `unstable_cache` (revalidate 300 s, tags por
   entidad) en `src/lib/data.ts`. Las mutaciones admin llaman `updateTag` — Next 16 exige
   perfil en `revalidateTag`, y `updateTag` da read-your-own-writes en Server Actions.
   Los errores y el contenido semilla **nunca** se cachean; el admin siempre renderiza
   fresco (dinámico).
6. **Observabilidad mínima viable**: `apps/web/src/app/api/health/route.ts` responde
   `200 {"ok":true}` o `503 {"ok":false,"db":"down"}` (sin detalles del error).
   `instrumentation.ts` en ambas apps registra `onRequestError` como JSON estructurado en
   Runtime Logs (sin cabeceras ni cuerpos, que podrían llevar credenciales).
   `.github/workflows/uptime.yml` sondea `/api/health` y la portada cada 15 min.
7. **Respaldo semanal cifrado**: `.github/workflows/backup.yml` (lunes 05:17 UTC) hace
   `pg_dump -Fc` de producción, lo cifra con AES-256-CBC/pbkdf2 (`openssl`) y lo publica
   como artefacto de GitHub Actions (retención 30 días). Requiere que el responsable cree
   los secrets `PRODUCTION_DATABASE_URL` y `BACKUP_ENCRYPTION_KEY`; si faltan, el job
   termina con aviso explícito (no falla en silencio). **No es PITR**: es un volcado
   restaurable; la retención larga exige descargarlo.
8. **Purga de analítica > 90 días**: Vercel Cron diario 06:17 → `/api/cron/purge-analytics`
   (admin). La ruta exige `Authorization: Bearer <CRON_SECRET>` con comparación en tiempo
   constante (`503` si el secreto no está configurado, `401` si falta o no coincide).
   `CRON_SECRET` creado en Vercel (producción) el 2026-11-07; la purga empieza a correr con
   el próximo deploy que incluya `vercel.json`.
9. **Plataforma**: Node 24 en `.nvmrc`, `engines` y CI (actions fijadas por SHA). CI ejecuta
   tests con `--coverage` (v8) y auditoría de dependencias **informativa**
   (`pnpm audit --prod --audit-level=high`, `continue-on-error`) en los jobs build y
   guards; los tests `*.db.test.ts` (integración con PostgreSQL real) corren contra el
   servicio `postgres:16` del workflow; E2E con Playwright Chromium.
10. **Documentación viva**: `docs-sync` sincroniza tablas de variables/scripts (README,
    DEPLOY, AGENTS) y `docs:check` bloquea drift en CI; ADR 0001 queda como histórico.

## Consecuencias

- **Sesiones invalidadas** una vez al desplegar el renombrado de cookie; el admin debe
  volver a autenticarse. **MFA es manual**: `ADMIN_TOTP_SECRET` no existe por defecto; sin
  la variable, el login es solo contraseña (estado actual publicado).
- El backup exige que el responsable cree dos secrets en GitHub; hasta entonces el workflow
  no produce volcados (aviso visible). Los artefactos caducan a los 30 días.
- El cron de purga solo actúa tras un deploy con el nuevo `vercel.json`; Vercel Cron envía
  el `Authorization` únicamente si `CRON_SECRET` existe en el entorno.
- Verificación local acotada: sin Chromium ni PostgreSQL accesibles desde entornos de
  desarrollo sin servicio, los tests de integración/E2E se ejercen en CI; localmente se
  verificó `next start` con curl (CSP con nonce en todas las páginas, `/api/health`,
  401/500 del cron, render condicional del campo TOTP).
- La CSP con nonce rompe cualquier script inline nuevo sin `nonce`: hay que leerlo de
  `headers()` igual que el tema anti-parpadeo y el JSON-LD.
- Retención legal/regulatoria de `analytics_events` queda soportada por la purga; si el
  negocio exige otra ventana, cambiar el `90` en `src/lib/purge-analytics.ts` (cubierto por
  tests de integración en CI).
