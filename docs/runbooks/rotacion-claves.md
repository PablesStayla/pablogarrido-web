# Runbook — Rotación de secretos (calendario trimestral)

> Nunca pegar secretos en chat, issues ni commits. Se rotan en el proveedor y se actualizan envs; los valores viven solo ahí.

## Inventario y cadencia

| Secreto | Dónde vive | Cadencia | Dueño |
|---|---|---|---|
| `AUTH_SECRET` (JWT admin) | Vercel admin + web (si aplica) | Trimestral o ante incidente | Pablo |
| `RATE_LIMIT_SECRET` (HMAC) | Vercel web + admin | Trimestral | Pablo |
| `CRON_SECRET` (crons) | Vercel admin | Trimestral | Pablo |
| `LLM_API_KEY` / `AI_SUGGEST_*` | Vercel admin | Trimestral | Pablo |
| `PRODUCTION_DATABASE_URL` | GitHub Actions secret | Cada 90 días | Pablo |
| `BACKUP_ENCRYPTION_KEY` | GitHub Actions secret | Anual o ante incidente | Pablo |
| `DATABASE_URL` / `DATABASE_SSL_CA` | Vercel web + admin | Según Supabase | Pablo |

## Procedimiento por secreto
1. Generar valor nuevo **en el proveedor** (nunca inventarlo; usar `openssl rand -base64/-hex` solo para HMAC/JWT aleatorios cuando el proveedor lo permita).
2. Crear/actualizar la **env en Vercel** (Production) del proyecto correspondiente; marcar Sensitive cuando exista la opción.
3. **Redeploy** del proyecto afectado.
4. Verificar humo: login admin (JWT) / llamada a cron con Bearer (`CRON_SECRET`) / un mensaje de contacto (rate limit).
5. Invalidar el valor anterior: eliminar de Vercel y/o revocar en el proveedor; confirmar que nada lo usa (logs 24 h).
6. Registrar fecha/operador en el issue de rotación (sin valores).

## Ante incidente (secreto expuesto)
- Rotar **antes** que rollback; asumir uso malicioso posible.
- Revisar logs de Vercel/Supabase del período de exposición.
- Documentar en post-mortem; si toca PII, seguir `docs/runbooks/incidente.md`.
