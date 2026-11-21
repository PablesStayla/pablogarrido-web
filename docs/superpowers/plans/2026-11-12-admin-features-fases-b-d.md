# Plan — Features del panel admin (fases B–D)

Fecha: 2026-11-12 · Rama: `feat/trabajo-2026-11-10`

Objetivo: cerrar el backlog aprobado tras la Fase A del rediseño del panel.
Se implementa en orden de riesgo: primero lo que no toca la base de datos.

## Fase B — Sin migración

- [ ] **B1. Acciones en la paleta ⌘K**
  - Nuevo proyecto / curso / plantilla → `/admin/*?new=1` (abre el formulario).
  - Exportar contenido → `GET /api/export` autenticado (JSON descargable).
  - Ver atajos de teclado → abre el diálogo de ayuda.
- [ ] **B2. Búsqueda y filtros de listas**
  - Proyectos: `?q=` (título, categoría, resumen, etiquetas) y orden manual/reciente.
  - Cursos y plantillas: `?q=` + `?status=draft|published`.
  - Mensajes: `?q=` (nombre, email, cuerpo) junto al filtro sin leer.
  - Filtrado en la capa de datos (`src/lib/data.ts`) con `ilike`.
- [ ] **B3. Atajos de teclado**
  - `g` + `d|p|c|t|m|a|s` navega; `?` abre la ayuda; `⌘K` ya existe.
  - Ignorar atajos al escribir en campos y con modificadores.
- [ ] **B4. Copiar enlace público por fila**
  - Proyectos → `/proyectos#<slug>`; cursos → `/cursos/<slug>`.
  - Copia con `navigator.clipboard`, feedback accesible (`aria-live`).
- [ ] **B5. Última actualización**
  - Mostrar `updatedAt` en proyectos, cursos y plantillas.
  - Dashboard: última actividad de auditoría.
- [ ] **B6. Dashboard accionable**
  - Tarjetas de atención: mensajes sin leer, sugerencias pendientes, borradores.
  - Acciones rápidas: nuevo proyecto/curso/plantilla, exportar.

## Fase C — Búsqueda global e historial (sin migración)

- [ ] **C1. Búsqueda global `/admin/buscar?q=`**
  - Consulta proyectos, cursos, plantillas, experiencia, formación y mensajes.
  - Entrada desde la paleta con el texto escrito.
- [ ] **C2. Historial y rollback desde `audit_log`**
  - Historial por entidad con diff legible (usar `diff.before/after` existente).
  - Restaurar una versión previa mediante whitelist de eventos y validación Zod.
  - Nueva vista `/admin/historial` y enlace por fila.

## Fase D — Base de datos

- [ ] **D1. Papelera (soft delete)**
  - Migración `deleted_at` en tablas de contenido.
  - Borrar mueve a papelera; `/admin/papelera` restaura o purga.
  - Consultas públicas excluyen filas borradas.
- [ ] **D2. Borradores y publicación programada**
  - `status`/`publish_at` en proyectos, cursos y plantillas.
  - La web solo muestra publicado y con `publish_at <= now()`.
- [ ] **D3. Biblioteca de medios**
  - Pendiente de decisión de almacenamiento (Supabase Storage / Vercel Blob / registro por URL).
  - Requiere alt obligatorio y variantes WebP.

## Verificación

- [ ] `pnpm lint`, `pnpm run type-check`, `pnpm test`, `pnpm docs:check`, `pnpm check:split`.
- [ ] `pnpm build` al tocar rutas o render.
- [ ] E2E local solo si hay PostgreSQL disponible.
- [ ] Sin commit ni push hasta que el usuario lo pida.
