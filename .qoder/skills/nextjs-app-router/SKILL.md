---
name: nextjs-app-router
description: Implementación y revisión para las aplicaciones Next.js App Router de este monorepo.
---

# Next.js App Router

## Cuándo usarla
Rutas, layouts, Server/Client Components, Server Actions, caché, revalidación,
metadata, formularios y despliegues Next.js.

## Lectura obligatoria
1. Revisar package.json y la versión instalada.
2. Leer la guía pertinente en node_modules/next/dist/docs/.
3. Seguir el bloque nextjs-agent-rules de AGENTS.md.

## Límites del monorepo
- Identificar si la ruta pertenece a apps/web o apps/admin.
- No importar módulos exclusivos del panel en la web pública ni al revés.
- Revisar los contratos compartidos y el aislamiento de build.
- Ejecutar pnpm check:split cuando cambie una frontera entre aplicaciones.

## Implementación
- Preferir Server Components; usar cliente solo cuando sea necesario.
- Validar entradas y permisos en el servidor: ocultar UI no es autorización.
- Validar Server Actions con Zod y comprobar sesión/rol.
- Respetar las reglas SSR e hidratación; evitar valores no deterministas.
- No asumir que una invalidación de caché en una app afecta a la otra.
- Mantener metadata, sitemap, robots, canonical, Open Graph e idioma.

## Verificación
Según alcance: pnpm lint, pnpm test, pnpm run type-check,
pnpm run check:split, pnpm build y pnpm run test:e2e.


> Qoder project-native copy. Canonical portable source: `.agents/skills/nextjs-app-router/SKILL.md`. Keep both copies synchronized when changing this Skill.
