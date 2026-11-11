# Runbook — Rollback de despliegue (Vercel)

> Cubre rollback de web/admin en Vercel. No revierte datos; para datos usar `restore.md`.

## Detección
- Alerta de uptime (`uptime.yml`) roja, 5xx sostenido, error de compilación en prod, o regresión funcional reportada.

## Pasos (objetivo < 15 min)
1. Confirmar alcance: ¿web pública, admin, o ambas?
2. En el proyecto Vercel afectado → Deployments → seleccionar el **último deployment READY conocido como bueno** → **Instant Rollback / Promote to Production**.
   - Alternativa CLI: `vercel rollback <deployment-url>` con la sesión del dueño.
3. Verificar tras rollback:
   - `curl -s -o /dev/null -w "%{http_code}" https://pablogarrido.vercel.app/api/health` → 200 (o la ruta de salud vigente).
   - Admin: cargar `/admin/login` (200 con Vercel Authentication o login propio según configuración vigente).
4. Congelar merges en `main` hasta identificar causa; crear issue Linear (o usar uno existente) con evidencia.
5. Si el deploy roto incluía migración DDL: **no** hacer rollback de datos automáticamente; evaluar compatibilidad hacia atrás (expand→migrate→contract) antes de tocar BD.
6. Comunicación: estado breve en el issue; no declarar "resuelto" sin paso 3.

## Notas
- El CV PDF, OG images y `llms.txt` son estáticos/Cacheados: tras rollback pueden servir versión anterior hasta TTL/ISR; aceptable.
- Si el problema es secreto filtrado: además de rollback, **rotar** (ver `rotacion-claves.md`) — el rollback no revoca credenciales.
