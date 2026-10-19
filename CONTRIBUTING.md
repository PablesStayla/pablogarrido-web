# Guía de Contribución — PEGM-web

Gracias por interesarte en contribuir a este proyecto personal de portafolio.

## Cómo contribuir

1. **Fork** el repositorio
2. Crea una **rama** desde `main`: `git checkout -b feat/nombre-de-la-feature`
3. Implementa tu cambio siguiendo las convenciones del repositorio
4. Ejecuta los checks locales: `pnpm type-check`, `pnpm lint`, `pnpm test`
5. Abre un **Pull Request** hacia `main`

## Convenciones de código

- **Idioma del código:** español (es-CL) para UI, comentarios y mensajes de error
- **Formato:** Biome (comillas dobles, punto y coma, 100 columnas)
- **Commits:** Convencionales (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`)
- **TypeScript:** Tipado estricto, sin `any` salvo en mocks de tests (justificado)
- **Tests:** Todo cambio nuevo debe incluir tests unitarios cuando aplique

## Requisitos para mergear un PR

Todos los siguientes deben pasar en verde antes del merge:

- [ ] `pnpm type-check` — sin errores
- [ ] `pnpm lint` — sin errores
- [ ] `pnpm test` — todos pasando
- [ ] `pnpm build` — build de producción exitoso
- [ ] `pnpm docs:check` — documentación actualizada
- [ ] Revisión de al menos un mantenedor (ver CODEOWNERS)
- [ ] Tests E2E aprobados en CI (cuando aplique)

## Flujo de trabajo recomendado

```bash
# 1. Sincronizar con main
git checkout main
git pull origin main

# 2. Crear rama de feature
git checkout -b feat/mi-nueva-funcionalidad

# 3. Implementar cambios
# ...

# 4. Ejecutar checks locales
pnpm type-check
pnpm lint
pnpm test
pnpm docs:check

# 5. Commit y push
git add -A
git commit -m "feat: descripción del cambio"
git push origin feat/mi-nueva-funcionalidad

# 6. Abrir PR en GitHub
```

## Documentación viva

Los archivos `AGENTS.md`, `README.md`, `DEPLOY.md` y `.env.example` contienen bloques generados automáticamente entre marcadores `<!-- BEGIN:docs-sync:* -->` y `<!-- END:docs-sync:* -->`. No los edites a mano. Si tu cambio afecta comandos, variables de entorno o rutas, ejecuta `pnpm docs:sync` antes de commitear.

## Panel de administración

El panel admin (`/admin/*`) es área crítica. Cualquier cambio requiere revisión obligatoria de un propietario según CODEOWNERS. Incluye tests para cualquier nueva Server Action o ruta de API.