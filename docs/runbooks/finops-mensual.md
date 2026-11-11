# Runbook — FinOps y control de coste ($0 objetivo)

> Revisión mensual, 10 minutos. Alimenta PRA-13. Ninguna obligación de pago se activa desde este repo.

## Inventario de cuotas (free tiers en uso)

| Proveedor | Recurso | Límite free (referencia; confirmar en el panel) | Riesgo si se agota |
|---|---|---|---|
| Vercel (Hobby) | Bandwidth/funciones | Límite mensual generoso; crons en Hobby = solo diarios* | Deploys/rutas limitados |
| Supabase | DB 500 MB + 2 proyectos + 50k MAU auth | Storage y egress | BD pausada/errores |
| Google AI Studio (Gemini) | `gemini-2.5-flash-lite` (web), Pro/Flash (admin) | RPM/RPD por modelo (ver panel) | Asistente degrada a fallback local |
| NVIDIA NIM (opcional) | `AI_SUGGEST_*` | Catálogo variable | Mejora IA cae a error (no a cobro) |
| GitHub Actions | Minutos en repo privado | 2 000 min/mes | CI en cola |
| Dependabot | PRs semanales | Sin coste | — |

\* Los crons configurados (`06:17 purge`, `06:37 reindex`, `lunes 07:07 ai-suggestions`) son diarios/semanales: compatibles con Hobby.

## Pasos de la revisión mensual
1. **Facturación**: Vercel → Usage; Supabase → Reports; Google AI Studio → Quotas; GitHub → Billing. Confirmar **$0** y límites > 20 % de margen.
2. **Alertas** (una vez, manual): crear alerta de presupuesto USD 1 en Vercel, Supabase y Google Cloud (Owner mismo). Sin esto, el mes puede cerrarse con cargo silencioso.
3. **DB size**: `SELECT pg_size_pretty(pg_database_size(current_database()));` → registrar; > 400 MB → plan de poda/archivo.
4. **Egress/ancho de banda**: Vercel Usage; picos > 80 % → revisar ISR/caché antes de tocar código.
5. **$/propuesta IA aceptada**: (llamadas LLM del mes × precio del modelo) / propuestas aplicadas. Objetivo Sprint 1: **$0**.
6. Registrar resultado como comentario en Linear PRA-13 o issue mensual; si algo excede, congelar features (regla del error budget de DEPLOY.md).

## Anti-patrones
- Activar servicios "por si acaso" (Redis, Sentry pago, analytics de pago) sin medir.
- Subir `AI_SUGGEST_MODEL` a un modelo de pago sin aprobación explícita.
- Cambiar cuotas/plan desde el CLI; toda subida de plan requiere OK del dueño por escrito.
