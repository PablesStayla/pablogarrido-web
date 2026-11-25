# Revisión UX del portafolio — Ingeniería y Datos

## Propósito

Optimizar la primera visita de un reclutador que evalúa un perfil de Ingeniería de
Procesos, Analítica Industrial, Data Analyst o Ingeniería de Datos junior.
La página debe demostrar trabajo concreto sin presentar ejercicios como experiencia laboral.

## Recorrido de lectura

| Momento | Qué debe entender la persona | Dónde |
| --- | --- | --- |
| Primeros 10 segundos | Identidad profesional, ingeniería y vínculo con programación | Hero |
| Primera exploración | Qué proyectos se pueden examinar, cuál usa datos sintéticos y cuál datos públicos | Sección «Más evidencia» |
| Siguiente minuto | Metodologías, indicadores, límites, documentación y código | /laboratorio#analitica y /indicadores-mineros |
| Validación | Formación, experiencia profesional acreditada y proyectos académicos | /cv y /proyectos |
| Contacto | Forma directa de comunicarse sin buscar en el pie de página | Header y sección Contacto |

## Principios aplicados

- **Evidencia antes que adjetivos:** los casos muestran métodos, tecnología y propósito.
- **Origen de datos inequívoco:** observatorio sintético frente a serie externa del Banco Mundial.
- **Una tarea, una acción:** enlaces «Explorar el observatorio» y «Examinar los datos abiertos».
- **Navegación visible:** menú móvil nativo accesible, con página activa mediante aria-current.
- **Continuidad editorial:** conserva tipografías, fotografía y estructura; la paleta «Traje» (`src/styles/globals.css`) toma sus colores del retrato.
- **Prueba rápida en el hero:** credenciales verificables (Codelco, UdeC/Fondecyt, herramientas) y descarga directa del CV en PDF.
- **Ilustración por proyecto:** cada destacado tiene su propia ilustración según su slug (`src/lib/project-art.ts`), sin relleno repetido.
- **Legibilidad:** se elevó el cuerpo de texto de hero y proyectos y se ampliaron objetivos táctiles.
- **Sin dependencia de animaciones:** respeta prefers-reduced-motion; enlaces y contenido siguen operativos.

## Revisión manual necesaria antes de fusionar

La revisión visual real de estas vistas permanece **pendiente**. No declarar
«UX validado» hasta realizarla en un despliegue de vista previa.

- [ ] 320 px: ningún título o etiqueta corta palabras inesperadamente.
- [ ] 390 px: menú abre, enlaces son operables, no hay scroll horizontal.
- [ ] 768 px: tarjetas y diagramas tienen espacio suficiente.
- [ ] 1280 px: jerarquía tipográfica y alineaciones estables.
- [ ] Modo claro y oscuro: contraste de texto y botones.
- [ ] Navegación solo teclado: foco visible en el menú, tarjetas y CTAs.
- [ ] Lector de pantalla: títulos, enlaces y datos de origen se anuncian correctamente.
- [ ] Pruebas E2E Playwright y auditoría de accesibilidad pasan.
- [ ] No existe un CTA hacia casos no disponibles en producción.
- [ ] Dependencias de Next.js y Zod tienen versiones parcheadas y auditadas.

## Qué no se hizo todavía

No se realizó investigación con usuarios, test A/B, ensayo de reclutadores,
medición real de conversiones ni auditoría manual WCAG. Es una iteración de
arquitectura de información e interfaz, no una certificación formal UX.

## Indicadores útiles una vez desplegado

Se puede medir interacción con enlaces a los casos, visitas a CV, uso de menú
móvil y clics de contacto, respetando las preferencias de privacidad y sin
registrar datos personales innecesarios. Evitar interpretar visitas como
postulaciones o contrataciones.

## Iteración siguiente: casos de estudio completos

Se añadieron dos páginas con arquitectura uniforme de cinco secciones, índice
contextual y una explicación que se puede recorrer en tres niveles:

1. **Lectura rápida:** encabezado, procedencia del dato y alcance profesional.
2. **Exploración:** método, visualizaciones y observaciones que se pueden comprobar.
3. **Auditoría:** CSV + Python descargables para el caso sintético, fuente oficial
   y Power Query M de ejemplo para el caso de datos abiertos.

El código en `public/demos/` es exclusivamente material publicable; CI debe
comparar cada archivo expuesto con su origen revisado mediante `cmp`.
El script Python soporta `--csv` para reproducir el análisis descargado sin
instalar dependencias de terceros.

### Comprobaciones adicionales antes de desplegar

- [ ] En `/casos/analitica-industrial`, el índice navega por las cinco secciones.
- [ ] CSV y Python descargan y `python3 pipeline.py --csv datos_sinteticos.csv`
      produce el resumen de 62 registros válidos con un rechazo.
- [ ] Tablas accesibles de valores visibles al expandir el control del dashboard.
- [ ] En `/indicadores-mineros`, el dashboard informa correctamente cuando falla la API.
- [ ] Fuente oficial y Power Query descargable están identificados correctamente.
- [ ] A 320, 390, 768 y 1280 px no hay desbordamiento de títulos ni controles.
- [ ] La navegación por teclado funciona en índice lateral, tablas, descargas y gráficos.
- [ ] CI ejecuta pruebas reales. Si los trabajos fallan antes de iniciarse,
      **no** tratar un fallo vacío como validación satisfactoria.
