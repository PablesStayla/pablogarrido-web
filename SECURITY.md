# Política de seguridad

Este repositorio contiene el código del sitio público y del panel privado de autor.
El repositorio es **privado**; aun así, estas pautas aplican a colaboradores y al
otro yo del autor.

## Cómo reportar una vulnerabilidad

**No abras un issue público** con detalles explotables. Usa uno de estos canales:

- Colaboradores: comunicación directa con el autor (issue cerrado o canal privado
  del equipo).
- Externos: el formulario de contacto público del sitio
  (<https://pablogarrido.vercel.app/#contacto>), describiendo el hallazgo de forma
  general; el autor dará seguimiento por correo.

Incluye: componente afectado (ruta/API/acción), cómo reproducirlo, impacto
esperado y, si puedes, una mitigación. No hay programa de recompensa (bug bounty);
el reporte se reconoce con permiso explícito de quien reporta.

## Alcance

- Aplicación web pública (`apps/web`) y su API (`/api/assistant`, `/api/analytics`,
  `/api/assistant/feedback`).
- Panel de administración (`apps/admin`): login, sesiones, TOTP, Server Actions y cron.
- Migraciones y políticas de base de datos (`drizzle/`).

Fuera de alcance: infraestructura de terceros (Vercel, Supabase), errores de
configuración del entorno de despliegue, y contenido publicado por el autor en
canales externos.

## Mitigaciones vigentes

- CSP estricta por petición con nonce; cabeceras de seguridad en ambos despliegues.
- Sesiones del panel: JWT HS256 en cookie `__Host-` HttpOnly/Secure/SameSite=Lax,
  revocación por epoch, scrypt para contraseñas y TOTP opcional.
- Rate limiting persistente (HMAC; nunca IPs ni correos en claro) en contacto,
  login y asistente.
- RLS en todas las tablas de Supabase; roles web/admin sin privilegios de dueño.

## Versiones soportadas

Solo la rama `main` desplegada en producción. No se mantienen ramas antiguas.
