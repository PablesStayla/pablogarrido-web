# Estándar de calidad integral — PEGM-web

**Estado:** plan de endurecimiento en progreso. Ninguna puntuación de Lighthouse,
certificación WCAG, auditoría de seguridad aprobada, ni éxito de CI se declara sin
una comprobación reproducible y fechada.

**Alcance:** portada ES/EN, proyectos, CV, laboratorio, casos de datos, cursos,
formulario, base de datos, panel privado, analítica consentida, despliegue y soporte.

## Diagnóstico inicial verificable (27 de octubre de 2026)

- Stack: Next.js 16 / React 19 / TypeScript / Tailwind / SQLite/Turso / Drizzle,
  con Vitest, Playwright, Biome y GitHub Actions.
- PR #38 (analítica sintética), #39 (datos públicos), #40 (UI/UX) y #41
  (casos editoriales): **abiertos en borrador**, encadenados. No afectan `main`.
- Los últimos trabajos de GitHub Actions se registraron como `failure` sin
  pasos ni logs. **No se ha demostrado que compilen, ejecuten tests o pasen auditoría.**
- El alcance de la analítica excluía las nuevas páginas. Esta rama añade dos
  rutas a una allowlist cerrada.
- El script de verificación de despliegue no cubría los casos ni sus descargas;
  esta rama agrega esas comprobaciones.
- El CI limitaba el evento `pull_request` a `main`, por lo que los PR apilados
  tampoco se validaban individualmente; esta rama amplía ese evento.
- La conexión de base de datos exige configuración remota en producción, y esta
  rama bloquea adicionalmente una URL `file:` al desplegar en Vercel.

## Criterios de aceptación por área

| Área | Condición obligatoria | Verificación | Estado |
| --- | --- | --- | --- |
| Integración continua | Build, tipos, lint, tests, E2E y guardas ejecutados y verdes | GitHub Actions | Pendiente de infraestructura CI |
| Dependencias | Auditoría de producción sin vulnerabilidades altas/críticas | `pnpm audit --prod --audit-level=high` | Pendiente de ejecución |
| Backend | Errores tratados, validación de entradas, fallos sin filtración de datos | Tests API y code review | Pendiente de revisión completa |
| Base de datos | Persistencia remota, migraciones y recuperación verificadas | Turso + prueba E2E | Requiere entorno de preview |
| Autenticación | Sesión segura, logout, expiración, rate limit, panel inaccesible al visitante | Playwright auth y revisión manual | Pendiente de reejecución |
| Privacidad | Analítica sin consentimiento no envía eventos; DNT/GPC respetados | Pruebas + red del navegador | Por verificar en preview |
| Frontend | Sin errores de consola, render ni navegación rota | Playwright + revisión visual | Por verificar en preview |
| UX | Flujos a CV, contacto y proyectos directos y comprensibles | Recorrido manual móvil/escritorio | Pendiente |
| Accesibilidad | Teclado, foco, textos alternativos, gráficos con tabla, contraste | Tests + auditoría WCAG 2.2 AA | Pendiente de auditoría manual |
| Responsive | Sin scroll horizontal accidental a 320, 390, 768 y 1280 px | E2E Playwright | Prueba añadida; falta ejecución |
| Rendimiento | Medir LCP, INP y CLS con datos de campo y laboratorio | Lighthouse + Web Vitals | No medido |
| SEO | Sitemap, canonicals, robots, títulos, datos estructurados coherentes | Smoke-deploy y Search Console | Cobertura ampliada; falta ejecución |
| Ingeniería/datos | Datos, unidades, supuestos y algoritmos trazables | Tests científicos + revisión de dominio | Implementación inicial, no validación Q1 |
| Internacionalización | Inglés comprensible y rutas consistentes, `lang` correcto | Revisión bilingüe | Incompleto; inglés parcial |
| Contenido/CV | Experiencia verificable, sin métricas inventadas ni casos confidenciales | Revisión editorial y de fuentes | Pendiente |
| Cursos | Catálogo coherente, contenido publicado y panel seguro | E2E + revisión en preview | Pendiente |
| Observabilidad | Errores de usuario y rendimiento sin recoger datos innecesarios | Analítica consentida | Parcial |
| Despliegue | Preview aprobado antes de `main`, rollback documentado | Vercel/Turso + humo en URL real | Pendiente |

Los criterios anteriores son **puertas de salida**, no un porcentaje ficticio
de avance ni un resultado de auditoría.

## Puertas de lanzamiento

### P0 — Seguridad, CI y consistencia

1. Los trabajos deben **iniciar realmente**; un estado `failure` sin pasos
   no demuestra fallo del código ni es aprobatorio.
2. Resolver el problema de aprovisionamiento/políticas de Actions:
   - comprobar ajustes de **Settings → Actions → General**;
   - comprobar permisos de ejecución y política de runners;
   - comprobar límites, facturación o minutos disponibles si corresponde;
   - revisar el estado del servicio de GitHub;
   - ejecutar nuevamente los checks. No asumir una causa sin evidencia.
3. Conservar actualización de Next.js/Zod y sincronización del lockfile del
   PR de seguridad; no suprimir auditorías por conveniencia.
4. Ejecutar sin fallos:
   `pnpm install --frozen-lockfile`,
   `pnpm lint`, `pnpm docs:check`, `pnpm test`,
   `pnpm run type-check`, `pnpm build`,
   `pnpm test:e2e` y `pnpm audit --prod --audit-level=high`.
5. Confirmar que el origen público del CSV/script coincida exactamente con
   los archivos de repositorio revisados, sin datos privados.

### P1 — Experiencia comprobable

- Capturas o vista previa real de portada, CV, casos, laboratorio, cursos,
  formulario y panel (solo mediante sesión propia y datos de prueba).
- Revisar móvil/desktop, navegación por teclado, contraste y movimiento reducido.
- No atribuir una experiencia industrial a proyectos sintéticos ni a datos públicos.
- Revisar traducciones EN y atributos de idioma.
- Auditoría Lighthouse y evaluación Core Web Vitals; registrar resultados
  **reales con fecha y URL**, sin fingir puntuaciones.

### P2 — Producción mantenible

- Configurar Turso remoto y credenciales únicamente en el proveedor de hosting;
  nunca añadir secretos al repositorio.
- Verificar migraciones, backup, restauración y semilla de contenido en un entorno
  de pruebas controlado. No cambiar la BD original sin plan de recuperación.
- Evaluar políticas de retención de analítica, logs y mensajes de contacto.
- Documentar procedimientos de rollback, alertas, mantenimiento y accesos.
- Tras la aprobación del preview: integrar PR apilados en orden
  **#38 → #39 → #40 → #41 → este PR** o rebasar responsablemente;
  revalidar cambios tras cada actualización de base.

## Comprobación pública después de desplegar

```bash
node scripts/verify-deploy.mjs https://dominio-que-controlas.cl
```

El verificador comprueba rutas públicas, atribución de casos, descargas, mapa
del sitio, imagen social, datos estructurados, cierre del panel y headers.
**No sustituye** E2E, seguridad, pruebas de base de datos ni una revisión visual.

## Observaciones de arquitectura

- El sitio agrupa portafolio, CMS, analítica propia y laboratorio en una
  sola aplicación. Es razonable a esta escala, pero requiere límites claros
  entre interfaces públicas, panel privado, fuente de datos y scripts de demo.
- Scripts y archivos descargables son **artefactos públicos deliberados**.
  Revisar contenido y licencias antes de publicarlos.
- Un `GET` exitoso de una página con API externa degradada no implica datos
  actualizados. La interfaz debe explicar el estado de la fuente.
- La base de datos personal y los cursos tienen operaciones con estado:
  requieren pruebas de autorización, respaldo y consistencia, no solo tipografía.

## Informe final requerido

Antes de declarar la versión «lista para publicar», dejar por escrito:
fecha, commit, URL preview, resultados CI, vulnerabilidades abiertas, mediciones
de rendimiento, incidencias de accesibilidad, revisión de enlaces, backup
verificado, riesgos aceptados y responsable de aprobación.
