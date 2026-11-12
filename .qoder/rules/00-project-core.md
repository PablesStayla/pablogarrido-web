# Reglas globales del proyecto

Aplica siempre junto con `AGENTS.md`, que es la fuente de verdad del repositorio. Si existe conflicto, detente, informa y prioriza la instrucción más específica de seguridad; no dupliques ni contradigas contratos.

- Antes de editar: identifica rama, estado Git, alcance, arquitectura afectada y criterios de aceptación.
- Conserva el monorepo de dos aplicaciones independientes: `apps/web` y `apps/admin`.
- Usa pnpm exclusivamente. No introduzcas dependencias, servicios ni patrones nuevos sin justificar coste y necesidad.
- Para tareas que afecten tres o más archivos, o impliquen arquitectura/datos/seguridad, presenta un plan antes de implementar.
- Trabaja en rama de tarea; no escribas en `main`. No compartas worktree entre sesiones escritoras.
- Distingue hechos, supuestos y propuestas. No inventes datos, pruebas, resultados, experiencia ni despliegues.
- Revisa el diff y ejecuta los gates pertinentes. Nunca declares una validación que no ejecutaste.
- No despliegues, publiques, migres, borres datos ni cambies permisos sin aprobación explícita.
