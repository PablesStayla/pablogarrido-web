# Runbook — Respuesta a incidentes (sitio/panel)

## Severidades
- **SEV1:** panel o BD caídos, datos en riesgo, o secreto filtrado → respuesta inmediata, rollback/rotación.
- **SEV2:** web pública degradada (5xx parciales, checkout del CV roto, formulario caído) → hotfix o rollback < 1 h.
- **SEV3:** defecto visual/menor sin pérdida de datos → issue normal en el backlog.

## Flujo (SEV1/SEV2)
1. **Confirmar y acotar**: uptime, `/api/health`, Vercel status, Supabase status. Una frase: qué se rompió, desde cuándo, quién reportó.
2. **Contener**: `rollback.md` si es deploy reciente; `rotacion-claves.md` si es credencial; cortar el cron relacionado si escribe datos sospechosos.
3. **Comunicar** (a sí mismo como responsable único + issue Linear): hora, síntoma, acción, ETA.
4. **Verificar recuperación** con humo reproducible (3 pasos del runbook de rollback), no por sensación.
5. **Post-mortem breve** (< 1 página): causa raíz, qué falló de detección, acción correctiva con fecha. Enlazar en el issue.

## Evidencia a conservar
- Logs del período (Vercel/Supabase), ids de deployment, resultados de checks. Sin datos personales ni secretos en el reporte.

## Datos personales en incidentes
Si se expusieron mensajes de contacto u otra PII: documentar alcance, notificar a quienes corresponda por email con hechos y pasos tomados; actualizar inventario PII (PRA-15). No minimizar.
