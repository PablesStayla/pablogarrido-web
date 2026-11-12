# Qoder IDE — configuración nativa del proyecto

Esta carpeta contiene adaptadores nativos de Qoder. La fuente global y portable sigue siendo `AGENTS.md`; las reglas Qoder deben mantenerse breves y específicas. Documentación oficial consultada: Rules, Skills, Custom Agents, Commands, MCP y Hooks de Qoder.

## Inventario versionado

- `.qoder/rules/`: cinco reglas de proyecto por ámbito.
- `.qoder/skills/`: diez Skills nativas, espejadas desde `.agents/skills/`.
- `.qoder/agents/`: ocho Custom Agents Qoder con permisos acotados.
- `.qoder/commands/`: cuatro comandos de proyecto invocables con `/`.
- `.qoder/hooks/`: hook de seguridad opcional y guía de activación.
- MCP: sin servidores activos versionados; ver [qoder-mcp.md](./qoder-mcp.md).

## Activación inicial en Qoder (Windows)

1. Abre la raíz del repositorio `pablogarrido-web` en Qoder.
2. Abre Settings → Rules. Crea/activa las reglas de proyecto desde `.qoder/rules/`:
   - `00-project-core.md`: Always Apply.
   - `10-frontend-nextjs.md`: Specific Files: `apps/web/**/*, apps/admin/**/*, src/components/**/*, src/styles/**/*`.
   - `20-backend-data.md`: Specific Files: `src/db/**/*, src/lib/data.ts, apps/**/src/app/api/**/*, apps/**/src/app/actions/**/*`.
   - `30-ai-data-gis.md`: Model Decision: trabajos que involucren IA, RAG, ML, analítica, Python, GIS o datos geoespaciales.
   - `40-quality-security.md`: Model Decision: revisiones, cambios sensibles, pruebas, autenticación, permisos, dependencias o publicación.
3. Reinicia Qoder o recarga el proyecto. En el chat escribe `/` y comprueba que aparecen las diez Skills y cuatro Commands.
4. Abre Settings → Agent. Comprueba que aparecen los ocho agentes de proyecto. Revisa permisos y modelo antes de utilizarlos; no habilites permisos de escritura para `security-reviewer` ni `qa-evaluation-engineer`.
5. Ejecuta una tarea inocua en Ask primero: pide que explique la arquitectura y cite los archivos que leyó. Luego prueba `/review` sobre un diff pequeño.
6. Confirma que Qoder reconoce `AGENTS.md` y no contradice el stack pnpm.

Qoder documenta reglas de proyecto en `.qoder/rules`, Skills en `.qoder/skills/<name>/SKILL.md`, agentes en `.qoder/agents/<name>.md` y comandos en `.qoder/commands/`. Las reglas pueden requerir selección de tipo/alcance desde Settings → Rules; los archivos por sí solos no prueban que estén activadas.

## Uso diario recomendado

- `/feature`: implementar funcionalidad con plan, pruebas y documentación.
- `/review`: revisión independiente sin editar.
- `/security-audit`: auditoría no destructiva.
- `/release-check`: checklist previo a release; no hace merge ni deploy.
- Invoca agentes con `/orchestrator`, `/software-architect`, `/frontend-engineer`, `/backend-data-engineer`, `/ai-engineer`, `/data-science-gis-engineer`, `/security-reviewer` y `/qa-evaluation-engineer` cuando corresponda.

## Sincronización de Skills

Los archivos `.qoder/skills/*/SKILL.md` son copias nativas para Qoder; los originales portables están en `.agents/skills/*/SKILL.md`. Si modificas una Skill, actualiza ambas copias en el mismo PR. No mantengas dos procedimientos divergentes.

## Límites de automatización

- Los agentes son Custom Agents reales de Qoder, pero Qoder decide su invocación; no significa que todos se ejecuten en cada tarea.
- Los Commands son prompts reutilizables, no pipelines de CI.
- Los hooks de Qoder IDE requieren registrarse en la configuración local del usuario. Este repo no puede activar de forma remota `~/.qoder/settings.json`.
- No se configura MCP con tokens ni acceso a producción en el repositorio.
- No asumir que una prueba local demuestra que la IDE cargó cada extensión: verificar desde el chat y Settings.
