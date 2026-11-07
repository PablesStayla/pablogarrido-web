# Especificación de Diseño: Rediseño Frontend de Alto Impacto

**Fecha:** 31 de octubre de 2026  
**Objetivo:** Transformar la web personal de Pablo Garrido de una estética sintética ("plantilla de IA") a un sitio de **Ingeniería Metalúrgica & Analítica Industrial de Alto Impacto**, diseñado para maximizar la retención, autoridad profesional y visitas.

---

## 1. Diagnóstico de Problemas Actuales

1. **Clichés visuales de IA:**
   - Crucecitas `+` decorativas (`.portrait-cross`).
   - Fondo gris-celeste de marco fotográfico (`#9daebb`).
   - Cuadro flotante desalineado a la izquierda (`.portrait-note`).
   - Buscador emergente `⌘K` desmedido para un sitio personal de pocas páginas.
2. **Jerarquía tipográfica desproporcionada:**
   - Título hero de 136px contrastando con textos secundarios en 8px–10px difíciles de leer.
3. **Omisión de secciones clave en la navegación:**
   - La barra de navegación omite el enlace a **Cursos**, que es una de las principales ofertas del sitio.
4. **Falta de foco en el diferenciador técnico:**
   - El laboratorio interactivo (flotación, balances, Pourbaix) y los casos con datos mineros reales quedan relegados a enlaces de texto plano bajo los botones principales.

---

## 2. Decisiones de Diseño

### 2.1. Barra de Navegación (`SiteHeader`)
- Logo/Marca: **Pablo Garrido** con punto en cobre.
- Enlaces visibles y limpios:
  - **Inicio** (`/`)
  - **Cursos** (`/cursos`)
  - **Laboratorio** (`/laboratorio`)
  - **Proyectos** (`/proyectos`)
  - **CV** (`/cv`)
- Selector de idioma discreto (**ES / EN**).
- Botón de acción: **Contactar** (destacado con borde/relleno cobre).
- Eliminación del botón `⌘K` del encabezado para limpiar el ruido visual.

### 2.2. Hero de Alto Impacto (`Portfolio`)
- **Titular directo y contundente:**
  - *Pablo Garrido*
  - Subtítulo: *Ingeniero Civil Metalúrgico · Optimización de Procesos & Analítica de Datos*
- **Propuesta de valor:**
  - Párrafo claro y profesional destacando formación en la Universidad de Concepción, experiencia en flotación por espumas, balances metalúrgicos y ciencia de datos aplicada a la minería.
- **Fotografía profesional integrada:**
  - Retrato limpio sin recuadros grises ni cruces `+`, con esquinas redondeadas modernas y sombra sutil.
- **Llamadas a la acción (CTAs):**
  - Botón principal: *Ver Cursos & Formación* (`/cursos`)
  - Botón secundario: *Simuladores Metalúrgicos* (`/laboratorio`)
  - Enlace rápido a *Descargar CV (PDF)*.
- **Barra de credenciales de impacto:**
  - *Universidad de Concepción* (Alma máter)
  - *Procesamiento de Minerales & Flotación* (Especialidad técnica)
  - *Simuladores & Analítica Abierta* (Evidencia demostrable)

### 2.3. Showcase del Laboratorio Metalúrgico (Portada)
- Tarjeta interactiva destacando los simuladores:
  - *Cinética de Flotación por Espumas* (modelo de primer orden interactivo)
  - *Balance de Masa en Circuitos*
  - *Diagramas de Pourbaix (Eh-pH)*
- Enlace directo a probar los modelos en tiempo real.

### 2.4. Muestra de Cursos de Formación
- Grid con el catálogo de cursos publicados, precio en CLP y llamada a ver la ficha detallada.

### 2.5. Ajustes de Estilos Globales (`globals.css`)
- Eliminación de clases obsoletas: `.portrait-cross`, `.portrait-note`, microtextos menores a 12px.
- Escala tipográfica profesional:
  - Títulos principales: 44px–52px (desktop), 34px (móvil).
  - Títulos de sección: 28px–32px.
  - Texto de lectura: 15px–16px con interlineado holgado (`leading-relaxed`).
- Paleta: Blanco/marfil cálido, grafito oscuro de alto contraste y acento cobre industrial (`#c2410c` / `#ea580c`).

---

## 3. Plan de Implementación

1. **Fase 1:** Actualizar `src/components/site-header.tsx` (añadir Cursos, remover ⌘K invasivo, limpiar estilos).
2. **Fase 2:** Rediseñar la sección Hero en `src/components/portfolio.tsx` y limpiar `.portrait-*` en `src/styles/globals.css`.
3. **Fase 3:** Añadir el bloque de Showcase del Laboratorio y Cursos en la portada (`src/components/portfolio.tsx`).
4. **Fase 4:** Verificación de pruebas unitarias, linting, tipos, sincronización de monorepo (`check:split`) y despliegue a producción.
