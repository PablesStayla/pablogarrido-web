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
