# ADR 0003 — Mejora IA: la IA propone, el humano aprueba

- **Estado:** Aceptado
- **Fecha:** 2026-11-11
- **Relacionado:** PR #68 (`ai_suggestions`, cron semanal, UI `/admin/sugerencias`), `docs/enterprise-elevation-plan.md` §3
- **Supersede:** ninguna

## Contexto

Se añadió un módulo de propuestas editoriales generadas por LLM (SEO/contenido/UX) que
sugiere cambios sobre el contenido del sitio. La alternativa considerada fue que la IA
publicara cambios directamente.

## Decisión

1. **La IA nunca publica sola.** Toda propuesta pasa por aprobación explícita en
   `/admin/sugerencias` (Aplicar y publicar / Descartar).
2. **Lista blanca de objetivos** (`ALLOWED_TARGETS`): la IA solo puede proponer cambios
   sobre rutas/campos conocidos; nada fuera de la whitelist se aplica.
3. **Transacción anti-deriva** al aplicar: si el contenido cambió desde la propuesta,
   se rechaza la aplicación (el humano ve el conflicto), nunca se sobreescribe ciego.
4. **Auditoría** de generar/aplicar/descartar en `admin_audit_log`.
5. **Presupuesto acotado:** máx. 12 propuestas por corrida semanal (lunes 07:07 UTC),
   vía `AI_SUGGEST_*` o `LLM_*`; free tier preferido; coste objetivo $0.
6. El chatbot público y Mejora IA son **dos claves/identidades LLM** distintas
   (`LLM_API_KEY` de web vs. admin); una fuga de la admin no compromete al chatbot.

## Consecuencias

- Mejora IA inerte hasta cargar `LLM_API_KEY`/`AI_SUGGEST_*` en admin Production + redeploy (responsable: dueño).
- Las reglas determinísticas (meta ≤155, alt ausente, links rotos, peso) quedan como complemento por decidir; no sustituyen la aprobación humana.
- Ninguna puntuación de calidad de sugerencias se declara sin medir la tasa de aceptación real.
