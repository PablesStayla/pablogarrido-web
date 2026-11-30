# Inventario de datos personales (PII) — PEGM-web

> Fecha: 2026-11-29 · Base: `src/db/schema.ts`, `apps/web/src/app/(site)/privacidad/page.tsx` y crons (`apps/admin/vercel.json`).
> Este inventario alimenta PRA-11. No declara cumplimiento legal: declara **qué hay y dónde**.
> Base legal asumida = consentimiento/ejecución contractual para contacto y compras; analítica cookieless anónima (DNT/GPC respetado). Confirmar con asesor si el proyecto crece.

| Tabla | Datos | Clasificación | Retención / purga | Acceso |
|---|---|---|---|---|
| `users` | `email`, `name`, `password_hash` (scrypt), `session_epoch` | PII directa (solo Pablo, admin) | Mientras el panel exista; sin auto-purga | Rol admin (RLS) |
| `messages` | `name`, `email`, `body`, `read`, `created_at` | **PII directa** (remitente de contacto) | Sin auto-purga — decisión pendiente: purga a 24 meses o a solicitud | Rol admin |
| `purchases` | `buyer_name`, `buyer_email`, `amount_clp`, `status`, `source`, `mp_preference_id`, `mp_payment_id`, `public_token_hash`, `created_at` | **PII directa + transaccional** (comprador) | Sin auto-purga (soporte de acceso y respaldo contable; anonimización/borrado a solicitud sujeto a obligación tributaria) | Rol web (creación/consulta por token) / admin |
| `purchase_items` | `purchase_id`, `product_type`, `product_id`, `slug`, `title`, `unit_price_clp` | Transaccional (vinculada a `purchases`) | Borrado en cascada al eliminar `purchases` (`ON DELETE CASCADE`) | Rol web / admin |
| `payment_events` | `mp_payment_id`, `topic`, `payload` (jsonb webhook MP), `signature_valid`, `processed`, `error`, `received_at` | Operativa / PII potencial en `payload` externo | Sin auto-purga — decisión pendiente: purga de payloads antiguos (> 90/180 días) | Rol web (webhook) / admin |
| `audit_log` | `user_email`, `action`, `entity`, `detail`, `event`, `ip_hash` (HMAC, nunca IP en claro), `user_agent`, `created_at` | PII indirecta (admin) | Sin auto-purga (registro operativo) | Rol admin |
| `analytics_events` | `visitor_id`, `session_id` (id aleatorios, sin IP), `page_id`, `path`, `label`, `source`, `campaign`, `device`, `ts` | Pseudónima; sin identificadores directos | **90 días**, cron `purge-analytics` diario 06:17 UTC | Rol web (escritura) / admin (lectura) |
| `rate_limits` | `key` (HMAC de IP), ventanas | Pseudónima | Ventanas efímeras; índice por `window_start` | Roles web/admin |
| `assistant_chunks` | Contenido del asistente (corpus propio) | Sin PII (contenido propio) | Reindex diario 06:37 UTC | Roles web/admin |
| `ai_suggestions` | Propuestas de IA sobre contenido (sin PII) | Sin PII | Persistente (histórico de aprobación) | Rol admin |
| `settings`, `projects`, `experience`, `education`, `certifications`, `skills`, `languages`, `courses`, `lessons`, `templates` | Contenido editorial público/semiprivado | Sin PII (datos profesionales propios) | Mientras aplique | Público (lectura) / admin (escritura) |

## Proveedores externos (encargados)
- **Vercel:** alojamiento y runtime serverless de `apps/web` y `apps/admin`.
- **Supabase:** base de datos PostgreSQL.
- **Mercado Pago:** procesamiento de pagos Checkout Pro (nunca se almacenan datos de tarjeta en PEGM-web).
- **Proveedor LLM configurado (`LLM_BASE_URL`):** recibe únicamente el texto de la consulta cuando un visitante usa `/api/assistant`.

## Derechos del interesado (proceso manual)
1. `pablogarrido.vercel.app/#contacto` (o correo indicado en `/privacidad`) para solicitar acceso, rectificación o borrado.
2. Borrado de mensajes de contacto: `DELETE FROM messages WHERE email = $1` (y notificar al solicitante).
3. Solicitudes sobre compras (`purchases`): verificar si aplica conservación tributaria/contable; si procede anonimización, reemplazar `buyer_name`/`buyer_email` manteniendo el registro agregado o eliminar la fila (cascada sobre `purchase_items`) según corresponda.
4. La analítica es anónima/pseudónima y rota/purga sola a 90 días; no existe vínculo técnico con una persona.
5. Registrar la solicitud y la acción en `audit_log` (evento `privacy.delete_request`).

## Pendientes honestos
- La purga de `messages` a 24 meses **no está implementada**; requiere decisión del dueño (¿auto-purga o retención indefinida con borrado a solicitud?).
- La purga de `payment_events.payload` antiguos **no está implementada**; conviene decidir ventana (p. ej. 90 o 180 días) para no acumular payloads crudos de Mercado Pago indefinidamente.
- `audit_log.user_agent` puede incluir pistas de dispositivo; aceptado como operativo, no se usa para perfilado.
- Verificación en BD de la última purga (`SELECT max(created_at) FROM analytics_events`) → parte del cierre de PRA-11.
