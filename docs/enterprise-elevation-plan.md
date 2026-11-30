# Plan enterprise — Elevación 360° de pablogarrido-web

> Fecha: 2026-11-06 · Rama de trabajo: `arena/86b1a64e-pablogarrido-web` · Horizonte Sprint 1: 30 días (mayormente $0) · Responsable: Pablo (asistido por agente)
> Base verificable: README/DEPLOY/AGENTS, CI verde, prod web+admin READY, 0004/0005 aplicadas en Supabase prod. Backup sigue en rojo a propósito (#66). 350 tests (24 omitidos sin `TEST_DATABASE_URL`).

## Principios de gobierno

1. **Nada entra a `main` sin CI verde + OK explícito.**
2. **Ninguna afirmación se declara sin comprobación reproducible y fechada** (no "debería funcionar").
3. **Seguridad y recuperación antes que features.**
4. **Free tier primero; pago solo con ROI demostrable y tope de gasto.**
5. **Una página de estado por área**: brecha → acción → evidencia → fecha.
6. **El plan vive en Git**; la ejecución se rastrea en Linear (cuando el dueño lo autorice).

## Estado actual consolidado (verificado)

| Área | Estado | Evidencia |
|---|---|---|
| Producción web+admin | READY | Vercel, post-merge #68 |
| CI/CD | Verde | GitHub Actions; lint/type-check/test/docs:check |
| BD prod | Migraciones 0004/0005 aplicadas | Supabase `list_migrations`, FK `lessons_course_id_courses_id_fk`, RLS on `ai_suggestions` |
| Mejora IA | Desplegada, INERTE | Falta `LLM_API_KEY` (o `AI_SUGGEST_*`) en admin + redeploy |
| Backup/restore | ROJO deliberado | #66; faltan `PRODUCTION_DATABASE_URL` + `BACKUP_ENCRYPTION_KEY` |
| Tests | 350 unit/BD + 57 E2E | README; E2E corren CI; axe en E2E |
| Lighthouse | Programado, sin corrida | Lunes 07:23 UTC o dispatch |
| Load test (k6) | 1ª corrida pendiente repetir | workflow `load-assistant.yml` |
| Observabilidad | Parcial | Web Vitals + uptime workflow; sin error tracking externo |
| Coste | ~$0/mes | Sin servicios de pago activados |

## Plan por área (acción, prioridad, puerta de salida)

### 1. Respaldo y recuperación de desastres (P0)
- **Brecha:** workflow de backup rojo a propósito; restore nunca probado.
- **Acciones:** (a) dueño carga `PRODUCTION_DATABASE_URL` + `BACKUP_ENCRYPTION_KEY` en GitHub Actions; (b) `workflow_dispatch` del backup; (c) **restore de prueba** a base temporal + verificación de conteos (2 cursos/2 lecciones) y RLS; (d) runbook `docs/runbooks/restore.md` con RPO ≤ 24 h / RTO ≤ 4 h; (e) archivar backups cifrados fuera del repo (retención 30 días).
- **Puerta:** un restore real documentado y fechado en este archivo.

### 2. Seguridad y secretos (P0)
- **Acciones:** (a) escaneo de secretos en CI (gitleaks) + Dependabot/renovate con `pnpm audit --prod --audit-level=high` como gate; (b) calendario de rotación trimestral (`AUTH_SECRET`, `CRON_SECRET`, `RATE_LIMIT_SECRET`, `LLM_API_KEY`); (c) admin: `LLM_API_KEY` en Production (no en preview) + redeploy; verificar allowlist de cron con Bearer; (d) forzar TOTP en admin tras prueba; (e) pruebas RLS como tests de BD en CI; (f) `pnpm audit` semanal informativo.
- **Puerta:** gitleaks limpio, audit 0 altas/críticas, rotación agendada.

### 3. Mejora IA / asistente (P1, dentro del mes)
- **Acciones:** (a) crear admin Production `LLM_API_KEY` (2.ª clave o la misma del chatbot) + `LLM_MODEL=gemini-2.5-pro` (si la cuota free lo permite; si 429/403 → `gemini-2.5-flash`); (b) redeploy admin; (c) probar `/admin/sugerencias` → Generar → Aplicar y publicar; medir tasa de aceptación; (d) decidir **reglas determinísticas** (meta ≤ 155, alt ausente, enlaces rotos, peso de página) como complemento a la IA; (e) registrar aceptación/rechazo en auditoría (ya existe) y revisar `evals/` del asistente; (f) presupuesto: máx. 12 propuestas/semana, $0 con free tier; alertar si se usa pago.
- **Puerta:** ≥ 1 ciclo completo generado→aplicado→publicado con evidencia; decisión escrita sobre reglas determinísticas.

### 4. CI/CD y cadena de suministro (P1)
- **Acciones:** (a) fijar acciones del workflow por SHA; (b) branch protection: checks obligatorios `ci` + `check:split` + `docs:check`, sin push directo a `main`; (c) SBOM (CycloneDX) en release; (d) `pnpm --frozen-lockfile` ya vigente; (e) job `e2e` obligatorio en PRs a `main`; (f) cache de pnpm medido.
- **Puerta:** todos los workflows pines por SHA + branch protection verificada por API.

### 5. Base de datos (P1)
- **Acciones:** (a) disciplina de migraciones: DDL vía Supabase/SQL revisado o drizzle con journal reconciliado; **no** `drizzle-kit migrate` sobre prod; (b) patrón expand→migrate→contract para cambios destructivos; (c) revisar índices con `pg_stat_statements` (Supabase) mensual; (d) pooler de Supabase para conexiones serverless; (e) fixtures de `test-db.ts` actualizados en cada migración (hecho para 0004/0005).
- **Puerta:** cada migración futura pasa por PR + CI PostgreSQL efímero + registro en `supabase_migrations`.

### 6. Observabilidad y alertado (P1)
- **Acciones:** (a) error tracking gratuito (Sentry free o GlitchTip self-hosted; decisión: Sentry free, 5k eventos/mes) en web+admin con scrubbing de PII; (b) verificar `uptime.yml` (URL pública + admin login → 200) y destinatario de alertas; (c) logs estructurados con `requestId`; (d) SLO básico: disponibilidad mensual ≥ 99.5 %, errores 5xx < 0.5 %; (e) alertas: caída de uptime, backup rojo, cron 5xx.
- **Puerta:** un error sintético detectado y alertado extremo a extremo.

### 7. Rendimiento y Web Vitals (P1/P2)
- **Acciones:** (a) primera corrida Lighthouse (dispatch manual) y registrar baseline LCP/INP/CLS; (b) presupuestos: JS inicial ≤ 180 KB gz, LCP móvil < 2.5 s; (c) revisar imágenes (`next/image`, `sizes`), fuentes (preload Inter/Fraunces), ISR y `CACHE_REVALIDATE_SECRET` para invalidación instantánea; (d) segunda corrida k6 (mañana 06:17 UTC) aparte del weekly; (e) analítica hero→CV→contacto como embudo periódico.
- **Puerta:** Lighthouse ≥ 90 perf/SEO/best-practices/a11y o plan de brechas fechado.

### 8. Testing y calidad (P1)
- **Acciones:** (a) mantener 350+; aumentar tests de rutas críticas de auth/acciones de sugerencias; (b) E2E contra preview en cada PR; axe obligatorio; (c) evals del asistente con umbral mínimo (p.ej. ≥ 80 % respuestas con fuente) ejecutados nightly informativo; (d) cobertura v8 en CI con umbral de líneas ≥ 60 % y líneas nuevas ≥ 80 %; (e) pruebas de carga k6 trimestrales.
- **Puerta:** cobertura publicada en CI + evals con baseline fechada.

### 9. Accesibilidad (P1)
- **Acciones:** auditoría WCAG 2.2 AA: teclado, foco visible, orden de lectura, contraste, `alt`, tablas para gráficos, formularios con errores accesibles; corregir brechas; revisión manual con lector de pantalla (VoiceOver) en `/cv`, `/laboratorio`, `/en`.
- **Puerta:** reporte axe sin violaciones serias/críticas + checklist manual firmada.

### 10. SEO, contenido e i18n (P2)
- **Acciones:** (a) Search Console + Bing verificados, enviar sitemap; (b) completar inglés (`/en` detalle, CV/proyectos/laboratorio) o recortar promesas; (c) revisión editorial del CV (sin métricas inventadas); (d) `llms.txt` vigente; (e) datos estructurados validados (Rich Results); (f) enlaces internos del blog/casos.
- **Puerta:** indexación de las 10 páginas clave confirmada.

### 11. Privacidad y cumplimiento (P1)
- **Datos:** inventario PII (mensajes de contacto, analítica hasheada, auditoría admin); retención (purge-analytics cron) verificada; proceso "eliminar mis datos" por email; DNT/GPC respetados (ya); política `/privacidad` actualizada; DPA mental con Supabase/Vercel (sin transferencias fuera de lo documentado).
- **Puerta:** tabla inventario + fecha de purga verificada en BD.

### 12. Gobernanza, docs y continuidad (P2)
- **Acciones:** (a) ADRs vigentes (0001 Superseded, 0002 Aceptado); añadir ADR-0003 "Mejora IA: IA propone, humano aprueba" y ADR-0004 "Migraciones vía Supabase post-#68"; (b) runbooks: restore, rollback, rotación de claves, incidente; (c) DEPLOY.md como fuente de "cómo desplegar"; (d) README honesto: "no atribuir Lighthouse/CI no ejecutados"; (e) bus factor: este plan + ADRs + runbooks permiten operar al proyecto sin el autor por semanas.
- **Puerta:** 4 ADRs + 3 runbooks fechados.

### 13. FinOps / coste (P2)
- **Acciones:** alertas de facturación en Vercel/Supabase/Google Cloud (umbral USD 1); inventario de cuotas free (Supabase 500 MB, Gemini RPM, Vercel Hobby, Upstash); métrica "$/propuesta IA aceptada" (objetivo $0); revisión mensual de egress.
- **Puerta:** alertas configuradas + 1 reporte mensual.

## Sprint 1 (30 días, $0) — secuencia

**Semana 1 (mié 06 – mar 12):** #1 backup + restore real · #2 `LLM_API_KEY`/TOTP/secretos · #3 Mejora IA operativa y medida · #6 uptime verificado + Sentry free · Lighthouse dispatch · k6 re-run.
**Semana 2 (13 – 19):** #4 CI pins + audit gate + branch protection · #5 pooler/índices · #8 cobertura CI + evals nightly · #12 ADR-0003/0004.
**Semana 3 (20 – 26):** #7 presupuestos perf + `CACHE_REVALIDATE_SECRET` · #9 auditoría a11y · #10 Search Console/sitemap.
**Semana 4 (27 – dic 3):** #11 inventario PII + purga verificada · #13 alertas coste · #12 runbooks · auditoría de cierre vs. este plan (evidencia por fila) y publicación del resultado.

## KPIs del plan

| KPI | Hoy | Meta S1 | Meta 90 días |
|---|---|---|---|
| Backup restore probado | No | Sí (1 vez) | Trimestral |
| Disponibilidad (uptime) | Sin medir | ≥ 99.5 % | ≥ 99.9 % |
| Errores 5xx | Sin medir | < 0.5 % | < 0.5 % |
| Lighthouse perf (móvil) | Sin medir | ≥ 85 | ≥ 90 |
| Cobertura líneas | ~reportada | ≥ 60 % gate | ≥ 70 % |
| Propuestas IA aceptadas/semana | 0 (inerte) | ≥ 1 medida | proceso estable |
| Vulnerabilidades prod altas/críticas | 0 (audit) | 0 gate | 0 gate |
| Coste mensual | $0 | $0 | $0–5 |

## Riesgos y límites honestos

- **Solo mantenedor**: mitigado con ADRs/runbooks/CI, no con proceso pesado.
- **Vendor lock-in** (Vercel/Supabase/Gemini): aceptable por coste; documentos de salida en `docs/`.
- **IA propone, humano aprueba**: sin excepciones; la IA no publica sola.
- **Ninguna puntuación Lighthouse/WCAG/pen-test se declara sin ejecutarla.**
- Este plan no incluye SOC 2 ni auditoría externa: sin sentido para sitio personal; sí incluye disciplina equivalente de trazabilidad.

## Cierre de Sprint 1 (criterio global)

Builds y tests verdes, backup restaurado con evidencia, Mejora IA con ≥ 1 ciclo completo medido, uptime/Sentry activos, Lighthouse baseline registrado, inventario PII y alertas de coste configuradas, y este archivo actualizado con evidencia fechada por área.

## Bitácora de avance

### 2026-11-11 — lote ejecutado por agente (PR #68 #69 #70)
- Mejora IA desplegada (PR #68); migraciones 0004/0005 aplicadas en Supabase prod por orden explícita del dueño (`20261110234308`, `20261110234314`); RLS ON; FK `lessons_course_id_courses_id_fk` verificada.
- Plan versionado (PR #69, `b03d005`) y lote CI/docs (PR #70, `ca11748`): `check:secrets` en guards (526 archivos, 0 hallazgos), Dependabot semanal, ADR-0003/0004, runbooks restore/rollback/rotación/incidente.
- Uptime: añadido sondeo del panel admin (200/3xx/401 = vivo) — solo en esta rama hasta merge.
- Inventario PII: `docs/privacidad-pii.md` (mensajes = PII directa; analítica se purga a 90 días; `messages` sin auto-purga → decisión del dueño pendiente).
- FinOps: `docs/runbooks/finops-mensual.md` (revisión mensual 10 min, alertas USD 1 pendientes del dueño).

### 2026-11-30 — endurecimiento operativo, privacidad, analítica y 1.er baseline (PR #111)
- **Privacidad/PII:** `/privacidad` alineada con el almacenamiento real (contacto, Mercado Pago, asistente IA, `localStorage`/`sessionStorage`); `docs/privacidad-pii.md` actualizado con `purchases`, `purchase_items` y `payment_events`.
- **Analítica y rutas:** `isTrackablePublicPath` habilita medición en `/proyectos/[slug]`, `/cursos`, `/cursos/[slug]`, `/carrito` y `/privacidad` (excluye `/cursos/gracias`); `lab_interaction` reactivado en `/proyectos/simulacion-metalurgica-flotacion-pourbaix`.
- **Gobernanza y CI:** branch protection activada en `main` (`build`, `e2e`, `guards`, `strict: true`, `enforce_admins: true`, sin force-push ni borrado); crons `uptime.yml` (cada 6 h) y `load-assistant.yml` (semanal, solo `@pegm/web`) ajustados; 4 fallos reales de CI/E2E corregidos (roles `anon`/`authenticated` en `test-db`, tabla `assistant_chunks`, overflow 320 px y hash LHCI).
- **Backup semanal en verde:** run `46326851623` (48 s, `pg_dump` cifrado AES-256-CBC + HMAC-SHA256 subido como artefacto 30 días). *Restore real en base temporal sigue pendiente para cerrar P0.*
- **1.er baseline real de Lighthouse** (run `46329100497`, 2026-11-30, móvil):
  - `/`: Perf 76 (LCP 3,0 s, TBT 550 ms, CLS 0,006) · A11y 100 · BP 96 · SEO 100.
  - `/proyectos`: Perf 95 (LCP 2,7 s, TBT 110 ms, CLS 0,003) · A11y 98 (`heading-order`) · BP 96 · SEO 100.
  - `/cursos`: Perf 99 (LCP 1,2 s, TBT 100 ms, CLS 0,032) · A11y 100 · BP 96 · SEO 100.
- **Observabilidad:** `/monitoring` (túnel Sentry) responde 204 en producción.

### 2026-11-30 (tarde) — candados reales, deuda cero y estado verificado (PR #117–#124)
- **Candados de CI que antes solo estaban documentados:** cobertura diferencial ≥ 80 % bloquea cada PR; gitleaks sobre todo el historial (15 falsos positivos revisados a mano en `.gitleaksignore`); Lighthouse con umbrales (rendimiento ≥ 0,85; a11y/BP/SEO ≥ 0,95; mediana de 3 corridas).
- **Deuda:** errores de complejidad 22 → 0 (`scripts/complexity-baseline.json` vacío); `scripts/evals/run.mjs` 1.117 → 364 líneas + 7 módulos con tests; `legacy/` al tag `archivo/sqlite-pre-supabase`; `bun.lock` fuera (Vercel instala con pnpm 11.7.0, verificado en el log del build).
- **Lighthouse en producción** (run `46502147370`, mediana móvil): `/` 94 · `/proyectos` 92 · `/cursos` 96; a11y, buenas prácticas y SEO 100. La primera corrida de cada job (~67) es el arranque del runner, no el sitio.
- **Web Vitals reales (p75, 30 días):** LCP 1,9 s escritorio / 0,9 s móvil; INP 8 ms / 176 ms (n = 5 en móvil); CLS ≈ 0. Rendimiento real: bueno.
- **Embudo real (30 días):** ~22 visitantes (hash diario, sobrestima), 100 % tráfico «Directo», 1 descarga de CV, 0 clics de correo, **0 mensajes de contacto desde el 2026-11-07**. El cuello de botella es la adquisición, no la ingeniería.
- **Resuelto respecto de la lista de abajo:** restore verificado automáticamente en cada backup (job «Verificar descifrado y restore en Postgres efímero» en verde, run `46466831530`); `LLM_API_KEY`/`AI_SUGGEST_*` y `ADMIN_TOTP_SECRET` presentes en admin Production; purga automática de `messages` (730 d) y `payment_events` (180 d) desde #113.
- **Repo:** merge automático y borrado de ramas al mergear activados.

### Bloqueado por el dueño (no por ingeniería)
> Actualizado 2026-11-30: quedan **Search Console** (no hay verificación en el sitio), **alertas de facturación**, revisar las **10 sugerencias pendientes de Mejora IA**, y los PR de Dependabot #115/#116. La lista histórica sigue abajo.

- **Restore real** del artefacto de `backup.yml` en una base temporal + rotación de contraseña de Supabase si aún no se aplicó en Vercel (PRA-5).
- `LLM_API_KEY` en admin Production (+ `LLM_MODEL=gemini-2.5-pro`) + redeploy → Mejora IA operativa (PRA-3).
- Decisión reglas determinísticas; decisión purga de `messages` y `payment_events.payload`; Search Console; alertas de facturación.

### Sin afirmar
Restore real, WCAG manual con lector de pantalla, evals nightly del asistente — nada se declara verde sin ejecutarlo. Backlog Linear: PRA-5…PRA-17 (proyecto «PEGM-web — Elevación enterprise (Sprint 1)»).
