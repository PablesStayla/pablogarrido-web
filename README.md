# Pablo Garrido — Procesos, CFD y analítica de datos

Portafolio profesional con un recorrido visual al hacer scroll, perfil en español,
una biografía narrativa en `/mi-historia` y portada en inglés (`/en`). El contenido en `src/lib/content.ts` procede del CV
maestro: CODELCO, investigación CFD, formación y desarrollo de software.
METSIM se presenta como formación básica y JKSimMet como próximo aprendizaje.

La foto pública vive en `apps/web/public/pablo-garrido-sin-reflejo.png`. El CV descargable es una versión
profesional sin los datos de contacto de las referencias; el maestro permanece privado
fuera de `public/`. Para regenerarlo desde `/cv`, con el servidor de desarrollo activo:

```bash
pnpm cv:pdf
```

La portada en inglés tiene contenido editorial propio; las páginas detalladas de CV,
proyectos, laboratorio y panel siguen en español. Antes de publicar, configurar el
dominio en `NEXT_PUBLIC_SITE_URL` y las variables de producción de [DEPLOY.md](./DEPLOY.md).
El enlace de LinkedIn se oculta hasta introducir la URL real en Ajustes.

Despliegues independientes: [web pública](https://pablogarrido.vercel.app) y
[panel privado](https://pegm-admin.vercel.app). Estado de validación y limitaciones
en [DEPLOY.md](./DEPLOY.md).

El monorepositorio tiene aplicaciones independientes de frontend y panel con una capa de datos compartida. No hay servicios
de analítica ni IA de pago activados por defecto.

Sitio web personal, portafolio y **laboratorio metalúrgico interactivo** de
**Pablo**, Ingeniero Civil Metalúrgico (Concepción, Chile) — con **panel de
administración completo** para editar todo el contenido sin tocar código.

## Supabase PostgreSQL y lanzamiento dual

La capa de datos utiliza PostgreSQL con proyectos separados de preview y producción.
Las migraciones antiguas de SQLite se archivaron en el tag git `archivo/sqlite-pre-supabase` (`git show archivo/sqlite-pre-supabase:legacy/sqlite/`).
Para respaldar e importar datos con validaciones, ver
[docs/migracion-supabase.md](docs/migracion-supabase.md).
El lockfile y los snapshots PostgreSQL están generados. Cada aplicación tiene
un rol de acceso propio, con RLS y TLS verificado mediante el CA del proveedor.

## Arquitectura web y administración

Las rutas públicas están en `apps/web` y el administrador en `apps/admin`.
Consulta [docs/arquitectura-web-admin.md](docs/arquitectura-web-admin.md).
La integración de lanzamiento está en `codex/release-web-admin`; el estado de CI
y publicación se comprueba para el commit exacto antes de promoverlo.

## Calidad integral y estado de validación

El estándar para aprobar cambios de frontend, backend, privacidad, seguridad,
rendimiento, analítica, documentación y despliegue está en
[docs/calidad-integral.md](docs/calidad-integral.md).

Validación del 10 de noviembre de 2026 (rama de auditoría, fusionada en `main`):
builds independientes web y panel verdes; tipos limpios en ambos; lint y guardas
(check:split, docs:check) verdes; pruebas unitarias y de BD 350/350 con PostgreSQL
local (326 pasan y 24 se omiten con `describe.skipIf` sin `TEST_DATABASE_URL`);
57 tests E2E en 15 archivos Playwright (no ejecutados en este entorno; los corre
el job `e2e` de CI, incluida la auditoría axe de accesibilidad); 7 pruebas Python;
`pnpm audit --prod --audit-level=high` → 0 vulnerabilidades. Esto no atribuye un
resultado a CI remoto ni una puntuación de Lighthouse sin ejecutarlos.

```bash
# Comprobaciones locales; no equivalen a pruebas ya ejecutadas
pnpm install --frozen-lockfile
pnpm lint
pnpm docs:check
pnpm test
pnpm run type-check
pnpm build
pnpm test:e2e
pnpm audit --prod --audit-level=high
```

## ✨ Qué incluye

### Rutas

<!-- BEGIN:docs-sync:routes -->
| Ruta | Tipo |
|---|---|
| `/` | Página |
| `/admin` | Página |
| `/admin/ajustes` | Página |
| `/admin/analitica` | Página |
| `/admin/auditoria` | Página |
| `/admin/buscar` | Página |
| `/admin/cursos` | Página |
| `/admin/cursos/[id]` | Página |
| `/admin/educacion` | Página |
| `/admin/estado` | Página |
| `/admin/experiencia` | Página |
| `/admin/exportar` | API |
| `/admin/exportar/csv` | API |
| `/admin/habilidades` | Página |
| `/admin/historial` | Página |
| `/admin/login` | Página |
| `/admin/mensajes` | Página |
| `/admin/papelera` | Página |
| `/admin/plantillas` | Página |
| `/admin/proyectos` | Página |
| `/admin/seo` | Página |
| `/admin/sistema` | Página |
| `/admin/sugerencias` | Página |
| `/admin/ventas` | Página |
| `/api/analytics` | API |
| `/api/assistant` | API |
| `/api/assistant/feedback` | API |
| `/api/cron/ai-suggestions` | API |
| `/api/cron/purge-analytics` | API |
| `/api/cron/reindex-assistant` | API |
| `/api/health` | API |
| `/api/mp/webhook` | API |
| `/api/revalidate` | API |
| `/carrito` | Página |
| `/cursos` | Página |
| `/cursos/[slug]` | Página |
| `/cursos/gracias` | Página |
| `/cv` | Página |
| `/en` | Página |
| `/llms.txt` | API |
| `/monitoring` | API |
| `/privacidad` | Página |
| `/proyectos` | Página |
| `/proyectos/[slug]` | Página |
<!-- END:docs-sync:routes -->

Extras: **modo oscuro** (con persistencia y sin parpadeo), **paleta de
comandos** (`Ctrl/⌘ + K`), animaciones al hacer scroll, SEO (sitemap, robots,
JSON-LD), fuentes autoalojadas.

### Laboratorio (`/laboratorio`)
Cinco herramientas, con SVG puro en los gráficos y sin librerías de visualización:
1. **Analítica de procesos industriales** — caso de estudio con datos sintéticos,
   Python, validación, SQLite, SQL, dashboard React y pruebas reproducibles.
   Metodología y comandos: [analytics/industrial/README.md](analytics/industrial/README.md).
   **No representa experiencia industrial ni resultados de una planta real.**
2. **Cinética de flotación** — modelo de primer orden con controles en vivo
3. **Balance de masa** — fórmula de dos productos con mini-diagrama Sankey
4. **Diagrama Eh-pH (Pourbaix) del cobre** — fronteras de Nernst, retícula
   interactiva y detección de especie dominante (punto-en-polígono)
5. **Planta en vivo** — instrumentación virtual con 6 métricas y sparklines

### Caso de estudio industrial (`/casos/analitica-industrial`)
Ficha editorial con problema, validaciones, fórmulas, demo integrada y límites.
El pipeline y los datos sintéticos viven en `analytics/industrial/` del repositorio
(no se publican como descargas ni contienen información confidencial).

### Cartografía minera con SIG (`/casos/cartografia-minera`)
Mapa interactivo del cobre chileno (SVG + `d3-geo`, **sin teselas ni servicios
externos**): geometría de Chile continental desde Natural Earth 50m (**dominio
público**) vía `world-atlas@2.0.2`, y 14 faenas con coordenadas aproximadas
(±10 km) del distrito, curadas en `src/lib/cartografia-minera.yacimientos.json`.
Generación reproducible de la capa de Chile: `node scripts/prepare-cartografia-minera.mjs --write`;
verificación con `--check`. [Metodología y límites](analytics/qgis-chile-mining/README.md).
**No es cartografía oficial (ver Sernageomin/Cochilco).**

### Datos públicos de minería (`/indicadores-mineros`)
Indicador verificable de exportaciones de menas y metales en Chile (Banco Mundial,
WDI `TX.VAL.MMTL.ZS.UN`, **CC BY 4.0**). Consulta HTTP desde el servidor con
caché diaria, validación de valores, evolución histórica y evaluación retrospectiva
de modelo estadístico simple. La API es externa y el sitio informa cuando no está
disponible. [Metodología y Power Query](analytics/world-bank-chile/README.md).

### Panel de administración (`/admin`)
- Autenticación propia: **scrypt** (hash) + **JWT HS256** en cookie `HttpOnly`
  + proxy Edge de Next 16 (`apps/admin/src/proxy.ts`) que protege todas las rutas de `/admin`
- **Dashboard** con estadísticas, últimos mensajes y actividad
- CRUD completo: proyectos, experiencia, educación, certificaciones,
  idiomas, habilidades y ajustes del sitio (identidad, contacto, "sobre mí")
- **Bandeja de mensajes** del formulario de contacto (leído/no leído, borrar)
- **Auditoría** de todas las acciones del panel
- Cambio de contraseña desde Ajustes

## 🛠️ Stack (SOTA)

<!-- BEGIN:docs-sync:stack -->
| Herramienta | Versión | Rol |
|---|---|---|
| Next.js | 16.4.6 | Framework App Router, Server Actions, ISR, proxy (Turbopack) |
| React | 19.3.1 | UI |
| TypeScript | 7.0.2 | Tipado estricto (compilador nativo) |
| Tailwind CSS | 4.3.5 | Estilos con tema claro/oscuro (variables CSS) |
| Drizzle ORM | 0.45.4 | PostgreSQL tipado, migraciones controladas y semilla admin |
| node-postgres | 8.13.1 | Driver PostgreSQL para Supabase (solo servidor) |
| Biome | 2.6.9 | Linter + formatter (un solo binario, sin Babel) |
| lefthook | 2.2.4 | Hooks: pre-commit (docs, scripts, Biome, complejidad) y pre-push (tipos y tests) |
| Vitest | 5.1.2 | Tests unitarios |
| Playwright | 1.65.1 | Tests E2E |
| Zod | 4.6.7 | Validación de entradas en server actions |
| jose | 6.2.18 | JWT HS256 de sesiones (compatible con proxy runtime) |
| scrypt | — | Hash de contraseñas sin dependencias (Node crypto) |
<!-- END:docs-sync:stack -->

Fuentes: **Fraunces** (serif) + **Inter** — autoalojadas con `@fontsource`.

## 📁 Estructura

```
apps/
  web/src/app/         # Next.js público · páginas, SEO, analítica (incluye /mi-historia)
  admin/src/app/admin/ # Next.js privado · login, dashboard, editores
  admin/src/proxy.ts    # Protección de sesión
src/
  components/          # React, UI y laboratorio compartidos
  db/                  # Drizzle/PostgreSQL y semilla del administrador
  lib/                 # Consultas, acciones y validaciones compartidas
  styles/              # CSS compartido
drizzle/               # Migraciones originales; copias verificadas en cada app
scripts/               # Checks, E2E y despliegue
```

## 🚀 Desarrollo

```bash
pnpm install           # dependencias de Node.js + driver PostgreSQL
cp .env.example .env.local   # configurar DATABASE_URL, claves y entorno
pnpm dev               # → http://localhost:3000
```

Para datos administrables necesitas PostgreSQL: en desarrollo puede ser una instancia local; en Vercel, Supabase. No hay degradación a SQLite en esta rama.

**Acceso al panel:** `/admin` → `admin@pablo.cl` / `admin1234`
*(credenciales por defecto: cámbialas en Ajustes → Contraseña)*

Más comandos del proyecto:

<!-- BEGIN:docs-sync:commands -->
| Comando | Descripción |
|---|---|
| `pnpm dev` | Servidor público de desarrollo en :3000 |
| `pnpm dev:admin` | Servidor administrativo en :3001 |
| `pnpm build` | Compilar por separado ambas aplicaciones Next.js |
| `pnpm start` | Servidor de producción en :3000 |
| `pnpm type-check` | TypeScript estricto en web y admin |
| `pnpm test` | Pruebas unitarias (Vitest) |
| `pnpm test:watch` | Pruebas unitarias en modo watch |
| `pnpm test:coverage` | Pruebas unitarias con cobertura (v8, reporte texto + JSON para el candado diferencial) |
| `pnpm lint` | Biome: lint + formato (src, apps, scripts, tests) |
| `pnpm lint:fix` | Biome con corrección automática |
| `pnpm format` | Biome: solo formato |
| `pnpm check:agents` | Verificación multiagente (AGENTS.md, adaptadores, skills, packageManager pnpm) |
| `pnpm check:scripts` | Verificar scripts (sintaxis de todos los .mjs + importación de los módulos curados) |
| `pnpm check:split` | Comprobar aislamiento de rutas y archivos comunes de ambas aplicaciones |
| `pnpm check:secrets` | Escaneo de secretos de alta precisión sobre archivos versionados (complementa gitleaks en CI) |
| `pnpm check:complexity` | Complejidad ciclomática por función (1–5): falla ante errores nuevos o peores que la línea base heredada + avisos de tamaño, anidamiento y parámetros |
| `pnpm check:complexity:baseline` | Regenerar scripts/complexity-baseline.json (solo tras pagar deuda; nunca para aceptar errores nuevos) |
| `pnpm check:new-coverage` | Cobertura diferencial de líneas y ramas nuevas ≥ 80 % frente a origin/main (requiere coverage-final.json; en CI bloquea cada PR contra su rama base) |
| `pnpm check:circular` | Detectar importaciones circulares reales entre módulos (resuelve el alias @/) |
| `pnpm dup` | Detectar código duplicado: clones de 30+ líneas / 100+ tokens (jscpd) |
| `pnpm check:metrics` | Métricas enterprise locales: sin circulares + duplicación ≤ 1 % + complejidad ≤ 5 |
| `pnpm docs:sync` | Regenerar los bloques de documentación viva |
| `pnpm docs:check` | Verificar la documentación viva (candado de CI) |
| `pnpm ingest:assistant` | Reingerir el corpus del asistente IA (RAG) y regenerar embeddings en assistant_chunks |
| `pnpm db:generate` | Generar migración Drizzle |
| `pnpm db:studio` | Drizzle Studio (explorar la BD) |
| `pnpm db:reset` | Deshabilitado para PostgreSQL (no borrar datos remotos) |
| `pnpm db:test:up` | Levantar PostgreSQL desechable local pegm_e2e en Docker (compose.test.yml, mismo servicio que el CI) |
| `pnpm db:test:down` | Bajar el PostgreSQL de pruebas local y descartar sus datos |
| `pnpm test:e2e` | Suite E2E (web :3100, admin :3101 y BD aislada) |
| `pnpm evals:run` | Motor de evals de agentes (run/validate/baseline) |
| `pnpm evals:report` | Generar informes de evals (evals/reports/) |
| `pnpm cv:pdf` | Regenerar el PDF público del CV (requiere dev activo) |
| `pnpm prepare` | Instalar los hooks de pre-commit y pre-push (lefthook) |
| `pnpm totp:generate` | Generar un secreto TOTP base32 + URI para el autenticador del panel |
<!-- END:docs-sync:commands -->

### Variables de entorno (`.env.local`)

| Variable | Uso |
|---|---|
| `AUTH_SECRET` | Secreto para firmar sesiones (`openssl rand -hex 32`) — **obligatoria en producción** |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Solo al sembrar la DB la primera vez |
| `NEXT_PUBLIC_SITE_URL` | URL pública (sitemap, canonical, JSON-LD) — solo producción |
| `LLM_API_KEY` | Clave para el asistente IA (opcional; sin ella el asistente responde por recuperación local del contenido del sitio) |
| `LLM_BASE_URL` | Base OpenAI-compatible del proveedor (opcional; por defecto el endpoint OpenAI-compatible de Gemini) |
| `LLM_MODEL` | Modelo a usar (opcional; por defecto `gemini-3.5-flash`; p. ej. OpenAI/Groq vía su endpoint OpenAI-compatible) |

## ✏️ Cómo editar el contenido

- **Desde el panel** (`/admin`): todo el contenido se guarda en la base de
  datos y se refleja en las rutas públicas dinámicas sin esperar la caché ISR de otro despliegue.
- **Biografía narrativa**: `/mi-historia` es una página editorial en código.
  La portada muestra el nuevo resumen solo si los campos «Sobre mí» todavía
  coinciden exactamente con la semilla anterior o actual; cualquier texto
  personalizado desde Ajustes conserva prioridad.
- **Contenido inicial** (usado para sembrar la DB y como respaldo si la DB no
  está disponible): `src/lib/content.ts`.
- **Colores/tema**: bloque `@theme` y `.dark` en `src/styles/globals.css`.

## 🔒 Notas de seguridad y despliegue

- Sesiones: JWT HS256 en cookie `HttpOnly` + `SameSite=Lax` (+ `Secure` en producción;
  nombre `__Host-pk_session` desde 2026-11, ver [ADR 0002](./docs/adr/0002-hardening-supabase-2026-11.md)).
- Segundo factor opcional del panel: TOTP (`ADMIN_TOTP_SECRET`, `pnpm totp:generate`).
- CSP con nonce por petición (producción) vía `proxy.ts` en ambas apps.
- Contraseñas: scrypt con salt aleatorio por usuario (comparación en tiempo constante).
- Server Actions de administración validan la sesión en cada llamada y dejan
  registro en la auditoría. Next.js valida el origen de las acciones (anti-CSRF).
- Formulario de contacto: validación server-side + honeypot anti-bots.
- Cómo reportar vulnerabilidades: [SECURITY.md](./SECURITY.md).
- **Despliegue (Vercel + Supabase)**: guía completa paso a paso en
  **[DEPLOY.md](./DEPLOY.md)** (~15 min, costo $0 con free tiers). Incluye:
  - `AUTH_SECRET` es **obligatoria** en producción (el sitio falla a propósito si falta).
  - `NEXT_PUBLIC_SITE_URL` alimenta sitemap, canonical y JSON-LD.
  - Verificación post-deploy: `node scripts/verify-deploy.mjs https://tu-dominio.cl`.
  - Headers de seguridad HTTP activos solo en build de producción.
  Sin DB remota configurada, el sitio sigue funcionando con el contenido semilla
  (degradación elegante).

## CI

`.github/workflows/ci.yml` ejecuta en cada push y pull request tres jobs en
Ubuntu (Node 24, lockfile congelado de pnpm):

- **build**: auditoría de dependencias de producción como puerta dura (nivel alto;
  `pnpm audit --prod --audit-level=high`, desde 2026-11-10), lint (Biome; incluye la puerta de
  complejidad cognitiva ≤ 15 por función, `complexity/noExcessiveCognitiveComplexity`),
  complejidad ciclomática por función 1–5 (`check:complexity`; avisa además de
  funciones > 50 líneas, archivos > 400 líneas, anidamiento > 3 y parámetros > 4),
  ausencia de importaciones circulares (`check:circular`, con alias `@/` resuelto), duplicación de código
  ≤ 1 % con clones de ≥ 30 líneas (jscpd), documentación viva (`docs:check`),
  tests unitarios (Vitest + cobertura v8 con suelo sobre `src/`: líneas/declaraciones
  ≥ 40 %, ramas ≥ 48 %, funciones ≥ 40 %) y cobertura **diferencial** de código nuevo
  (≥ 80 % de líneas y ramas; mide lo que Vitest instrumenta: `src/` sin componentes y
  el directorio `scripts/`; las apps se validan con E2E y build), verificación de tipos
  y build de producción (Next.js + Turbopack).
- **e2e**: suite E2E completa de Playwright (Chromium; reporte HTML como artefacto),
  incluida `tests/e2e/a11y.spec.ts`: auditoría axe-core (WCAG 2.0/2.1 A y AA) de las
  páginas públicas principales; falla ante violaciones de impacto `serious` o
  `critical`.
- **guards**: consistencia multiagente (`check:agents`), sintaxis de scripts
  (`check:scripts`), aislamiento web/admin (`check:split`) y auditoría de
  dependencias de producción (puerta dura, nivel alto).

El suelo de cobertura, el 80 % diferencial y los umbrales de duplicación y
complejidad ciclomática son puertas duras, no metas: solo pueden subir (levantarlos
en un PR es bienvenido; bajarlos requiere justificar por qué). Única excepción
explícita: `scripts/complexity-baseline.json` registra la deuda ciclomática heredada
(23 funciones al 2026-11-26). Esa lista solo puede achicarse: el candado falla ante
cualquier función nueva por encima de 5 o ante una heredada que empeora, y
`check:complexity:baseline` se usa solo para retirar deuda ya pagada. No hay
exclusiones para ocultar violaciones nuevas. La auditoría de accesibilidad a11y cubre lo
escaneable por máquina (≈⅓ de los criterios WCAG); el resto requiere revisión manual.

Además, dos flujos fuera del CI principal vigilan el entorno real:
`.github/workflows/uptime.yml` (sondea `/api/health` y la portada cada 15 min) y
`.github/workflows/backup.yml` (volcado semanal de la BD cifrado con AES-256, como
artefacto de GitHub Actions).

Endurecimiento: token de solo lectura (`permissions: contents: read`),
cancelación de corridas obsoletas en PRs (`concurrency`), timeouts por job y
actions fijadas por SHA (Dependabot las actualiza semanalmente).
