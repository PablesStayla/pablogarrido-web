# Lanzamiento dual de PEGM

Objetivo: integrar portafolio, calidad, separación de aplicaciones y PostgreSQL en una versión verificable; publicar web y admin en proyectos Vercel independientes.

## Orden de ejecución

1. Preparar `codex/release-web-admin` en worktree propio, conservando las ramas existentes.
2. Resolver lockfile, formato, tipos, migraciones y pruebas; PostgreSQL local desechable para tests.
3. Preparar Supabase PEGM producción y preview independientes de PranaKaia, con RLS y roles limitados.
4. Configurar `pablogarrido-web` y `pegm-admin`, entornos, raíces y dominios; secretos fuera de Git e informes.
5. Comprobar preview, login, edición CMS entre aplicaciones, contacto, analítica, aislamiento y SEO.
6. Publicar versiones comprobadas; registrar URLs, commit, evidencia y limitaciones.

## Evidencia inicial

- La rama `feature/supabase-postgres-20261028` incluye separación y casos editoriales.
- Fallos confirmados: lockfile sin `pg`/`@types/pg`, import del OG de cursos al árbol anterior y formato sin aplicar.
- El grafo no autoriza el workspace; se verifica fuente directamente.
- La skill docs-sync referida en AGENTS no existe. Se usa `scripts/docs-sync.mjs` y su comprobación.
- Vercel: equipo `pegm`, dominio público existente `pablogarrido.vercel.app`.
- El usuario autorizó bases PEGM separadas en la organización seleccionada. Creación informada: US$0/mes.

## Validación y publicación

- 240 pruebas Vitest, 46 E2E y 7 pruebas Python pasaron. Lint, tipos, documentación, aislamiento, harness, scripts, auditoría y builds de ambas apps en verde localmente.
- Supabase producción y preview activos, con roles de runtime separados, TLS verificado, RLS en las 15 tablas y sin avisos del asesor de seguridad.
- Web y admin publicados por separado en Vercel; ambos builds remotos terminados.
- Smoke test de la web de producción en verde: rutas, PDF, casos, artefactos, OG, sitemap, robots, JSON-LD, headers y `/admin` 404.
- Flujo navegador → función Vercel → Supabase verificado: consentimiento registra pageview/rendimiento con país aproximado CL, y el formulario guarda una consulta marcada como prueba técnica (correo example.invalid, sin envío de email).
- Revisión visual: retirado el enlace público a la antigua ruta admin; correo público corregido según la primera página del CV maestro.
- GitHub Actions no inició jobs por facturación/límite de gasto (run 40760643525). PR #45 abierto; no se integra a main sin CI verde.
- Login y analítica comprobados contra preview desde los builds locales. La prueba interactiva del panel alojado queda a la espera de la sesión Vercel del propietario; el conector no puede crear accesos protegidos (403).
- No se atribuyen puntuaciones Lighthouse, auditoría WCAG exhaustiva ni prueba de restauración de backups.
