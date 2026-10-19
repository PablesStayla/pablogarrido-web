## Descripción

Una descripción clara y concisa de los cambios realizados.

## Tipo de cambio

Marca las opciones que apliquen:

- [ ] Bug fix (cambio que corrige un error)
- [ ] Nueva funcionalidad (cambio que añade funcionalidad)
- [ ] Cambio que rompe compatibilidad (fix o feature que causaría que la funcionalidad existente no funcione como antes)
- [ ] Documentación (cambio en README, AGENTS.md, DEPLOY.md, etc.)
- [ ] Refactorización (cambio que no corrige un error ni añade funcionalidad)
- [ ] Tests (añadir o corregir pruebas)
- [ ] Build/CI (cambios en el sistema de compilación o CI)

## Lista de verificación

Antes de solicitar la revisión, asegúrate de lo siguiente:

- [ ] `pnpm type-check` pasa en verde
- [ ] `pnpm lint` pasa en verde
- [ ] `pnpm test` pasa en verde (todos los tests)
- [ ] `pnpm build` pasa en verde
- [ ] `pnpm docs:check` pasa en verde
- [ ] Se añadieron o actualizaron tests para el cambio
- [ ] Se actualizó la documentación si corresponde
- [ ] El cambio sigue las convenciones de código (español, Biome, convencional commits)
- [ ] Se añadió entrada en CODEOWNERS si toca áreas críticas (`/app/admin/`, `/lib/actions/`, `/lib/data.ts`)

## Contexto adicional

Añade cualquier otro contexto o capturas de pantalla sobre el pull request aquí.