# Changelog

Todos los cambios notables de este proyecto se documentarán en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [Unreleased]

### Added

- Panel de administración de nivel senior completo: dashboard con 8 métricas, búsqueda global, detalle de mensaje, eliminación masiva, reordenamiento drag&drop, exportación CSV de 10 módulos y edición inline.
- Funciones de paginación en `src/lib/data.ts`: `adminPaginatedProjects`, `adminPaginatedExperience`, `adminPaginatedSkills`, `adminPaginatedMessages`, `adminPaginatedCourses`, `adminPaginatedTemplates`, `adminPaginatedEducation` con búsqueda y filtros.
- Pruebas E2E senior en `tests/e2e/panel-senior.spec.ts`: drag&drop, bulk delete, exportar CSV, búsqueda global, detalle de mensaje, edición inline.
- Pruebas unitarias para bulk reorder/delete de proyectos, experiencia y habilidades (`src/lib/actions/content.test.ts`).
- Pruebas unitarias para `adminSearch` (`src/lib/data.test.ts`).
- Pruebas de autenticación de exportación CSV (`src/lib/admin/export-auth.test.ts`).
- Documentación de gobernanza: `CODEOWNERS`, `SECURITY.md`, `CONTRIBUTING.md`.
- Templates de GitHub: issue templates (bug report, feature request), pull request template.
- GitHub Action `docs-sync-automation.yml` para sincronización de documentación viva en cada push.
- GitHub Actions `dependabot.yml` para actualización automática de dependencias.

### Changed

- `src/lib/data.ts`: importaciones de `drizzle-orm` actualizadas (`like`, `or`, `db.$count` → `count()`).
- `tests/e2e/panel-senior.spec.ts`: corregidos selectores de Playwright (`dragTo`, `toMatch`, `test.skip(true, ...)`).

### Fixed

- Tipos de TypeScript en `src/lib/data.ts` para queries encadenadas de drizzle-orm.

## [0.1.0] - 2026-10-19

### Added

- Versión inicial del sitio web personal (Next.js 16 + React 19 + Tailwind v4 + Drizzle + Turso).
- Panel de administración básico con CRUD de proyectos, experiencia, educación, habilidades, mensajes, cursos y plantillas.
- Autenticación de administrador con sesiones seguras.
- Auditoría de acciones de administrador (`audit_log`).
- Rate limiting compartido entre instancias serverless (`rate_limits`).
- Eventos de análisis anónimos (`analytics_events`).
