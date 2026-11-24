---
name: docs-sync
description: Sincroniza y valida los bloques generados y la prosa de la documentación viva de PEGM-web (AGENTS.md, README.md, DEPLOY.md y .env.example). Úsala cuando cambien comandos, variables de entorno, rutas, estructura o tooling.
---

# Sincronización de documentación viva (PEGM-web)

## Cuándo usarla
Siempre que un cambio agregue, modifique o elimine:
- Scripts en `package.json`
- Variables de entorno (`process.env.*` o `.env.example`)
- Rutas públicas/admin o archivos clave de estructura
- Versiones relevantes del stack

## Reglas clave
1. **No editar a mano** los bloques delimitados por `<!-- BEGIN:docs-sync:* -->` y `<!-- END:docs-sync:* -->`.
2. **Fuente de verdad de variables:**
   - Variables configurables del proyecto → declararlas en `.env.example` y documentarlas en `ENV_DOCS` dentro de `scripts/docs-sync.mjs`.
   - Variables internas de plataforma o runtime (p. ej. `NODE_ENV`, `VERCEL_ENV`, `NEXT_RUNTIME`) → registrarlas en `ENV_INTERNAL` dentro de `scripts/docs-sync.mjs`.
3. **Regenerar bloques:** ejecutar `pnpm docs:sync`.
4. **Revisar la prosa** fuera de los bloques generados en `AGENTS.md`, `README.md`, `DEPLOY.md` y `docs/agentes.md` para evitar contradicciones con los cambios realizados.
5. **Validar antes de cerrar:** ejecutar `pnpm docs:check` (debe salir en 0; también lo exige el hook pre-commit y CI).
