# Inventario de datos personales (PII) — PEGM-web

> Fecha: 2026-11-11 · Base: `src/db/schema.ts` y crons (`apps/admin/vercel.json`).
> Este inventario alimenta PRA-11. No declara cumplimiento legal: declara **qué hay y dónde**.
> Base legal asumida = interés legítimo/consentimiento para contacto; analítica cookieless sin consentimiento (DNT/GPC respetado). Confirmar con asesor si el proyecto crece.

| Tabla | Datos | Clasificación | Retención / purga | Acceso |
|---|---|---|---|---|
| `users` | `email`, `name`, `password_hash` (scrypt), `session_epoch` | PII directa (solo Pablo, admin) | Mientras el panel exista; sin auto-purga | Rol admin (RLS) |
| `messages` | `name`, `email`, `body`, `read`, `created_at` | **PII directa** (remitente de contacto) | Sin auto-purga — decisión pendiente: purga a 24 meses o a solicitud | Rol admin |
| `audit_log` | `user_email`, `action`, `entity`, `detail`, `event`, `ip_hash` (HMAC, nunca IP en claro), `user_agent`, `created_at` | PII indirecta (admin) | Sin auto-purga (registro operativo) | Rol admin |
| `analytics_events` | `visitor_id`, `session_id` (id aleatorios, sin IP), `page_id`, `path`, `label`, `source`, `campaign`, `device`, `ts` | Pseudónima; sin identificadores directos | **90 días**, cron `purge-analytics` diario 06:17 UTC | Rol web (escritura) / admin (lectura) |
| `rate_limits` | `key` (HMAC de IP), ventanas | Pseudónima | Ventanas efímeras; índice por `window_start` | Roles web/admin |
| `assistant_chunks` | Contenido del asistente (corpus propio) | Sin PII (contenido propio) | Reindex diario 06:37 UTC | Roles web/admin |
| `ai_suggestions` | Propuestas de IA sobre contenido (sin PII) | Sin PII | Persistente (histórico de aprobación) | Rol admin |
| `settings`, `projects`, `experience`, `education`, `certifications`, `skills`, `languages`, `courses`, `lessons`, `templates` | Contenido editorial público/semiprivado | Sin PII (datos profesionales propios) | Mientras aplique | Público (lectura) / admin (escritura) |

## Derechos del interesado (proceso manual)
1. `pablogarrido.vercel.app/#contacto` (o correo indicado en `/privacidad`) para solicitar acceso/borrado.
2. Borrado real: `DELETE FROM messages WHERE email = $1` (y notificar); analítica es pseudónima y rota/purga sola a 90 días.
3. Registrar la solicitud y la acción en `audit_log` (evento `privacy.delete_request`).

## Pendientes honestos
- La purga de `messages` a 24 meses **no está implementada**; requiere decisión del dueño (¿auto-purga o retención indefinida con borrado a solicitud?).
- `audit_log.user_agent` puede incluir pistas de dispositivo; aceptado como operativo, no se usa para perfilado.
- Verificación en BD de la última purga (`SELECT max(created_at) FROM analytics_events`) → parte del cierre de PRA-11.
