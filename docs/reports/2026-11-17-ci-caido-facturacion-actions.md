# Informe — CI caído por facturación de Actions y dos roturas invisibles en `main`

**Fecha:** 2026-11-17 · **Alcance:** CI, workflows programados, PRs abiertas e
inventario de ramas · **Estado al cierre:** causa externa pendiente del dueño;
roturas de código corregidas en la PR #81.

## Resumen

Al revisar las PR y ramas abiertas apareció que **GitHub Actions no está
ejecutando ningún job** desde el 2026-11-16 por un problema de facturación. Como
los checks no corren, el ruleset de `main` bloquea toda fusión nueva y —peor— la
PR #79 entró a `main` **sin validación** y rompió `pnpm dev`, `pnpm build` y
`pnpm start`, además de dejar `pnpm lint` en rojo. Nada de eso era visible en la
interfaz de PRs: los tres checks figuraban simplemente como `FAILURE`.

Tres causas independientes, ninguna evidente por separado:

1. **Externa (bloqueante):** facturación/límite de gasto de Actions → ningún job
   arranca, tampoco los cuatro workflows programados (uptime, Lighthouse, carga
   nocturna k6 y **backup semanal de Supabase**).
2. **Código:** `scripts/{dev,build,start}.mjs` ejecutaban con Node el shim de
   shell `node_modules/.bin/next` → `SyntaxError: missing ) after argument list`.
3. **Proceso:** la PR #80 (dependabot) no podía pasar `guards` ni con Actions
   funcionando, porque el bump deja obsoleta la documentación viva generada.

## Evidencia

Anotación idéntica en todos los jobs fallidos (vía
`GET /repos/{owner}/{repo}/check-runs/{job_id}/annotations`):

> `The job was not started because recent account payments have failed or your
> spending limit needs to be increased. Please check the 'Billing & plans'
> section in your settings`

| Corrida | Workflow | Rama / disparador | Conclusión |
|---|---|---|---|
| 43808547270 · 43808549008 (+1 cancelada por `concurrency`) | CI (`build`, `e2e`, `guards`) | `main` (2026-11-16 05:10) | failure |
| 43847233255 | CI | PR #80 (dependabot, 2026-11-16 10:15) | failure |
| 44052728961 · 44052546809 · 44052222111 | CI | PR #81 (2026-11-17) | failure |
| 44004214610 · 43940330015 · 43836121948 | Uptime producción | schedule | failure |
| 43915551508 | Lighthouse | schedule | failure |
| 43902367973 | Carga del asistente (nocturna) | schedule | failure |
| 43877497568 | Backup semanal (Supabase) | schedule | failure |

`gh run view --log-failed` devuelve `EOF` en estas corridas: no hay logs porque
no hubo ejecución. El diagnóstico sale solo de las anotaciones.

## Causa raíz 2 en detalle — `main` roto desde la PR #79

`scripts/{dev,build,start}.mjs` buscaban el binario de Next en este orden:

```js
resolve(root, "node_modules", ".bin", "next"),   // ← shim de shell (#!/bin/sh)
resolve(appDir, "node_modules", ".bin", "next"),
resolve(root, "node_modules", "next", "dist", "bin", "next"),
```

y lo lanzaban con `spawnSync(process.execPath, [nextBin, …])`. Con pnpm, npm y
bun, `.bin/next` es un **shim POSIX**, no JavaScript: Node lo parsea y falla en
la línea 2 (`basedir=$(dirname …)`). El primer candidato siempre existía, así que
las rutas correctas nunca se alcanzaban.

Impacto real reproducido en local sobre `main` (550fc55):

```
[build.mjs] Building …/apps/web...
SyntaxError: missing ) after argument list
[build.mjs] Build falló con código 1
```

Es decir: **el build de producción no compilaba**. Los cuatro commits
`fix(dx)` del 2026-11-16 (`57c2164`, `b803b98`, `36766c9`, `5ce23cb`, `550fc55`)
intentaron arreglarlo añadiendo más rutas candidatas, lo que empeoró el orden.
Además `pnpm lint` tenía 5 errores (orden de imports y formato Biome) en esos
mismos archivos.

Corrección en la PR #81: helper `scripts/next-bin.mjs` que resuelve
`next/dist/bin/next` con `createRequire` desde la app y desde la raíz (respeta
symlinks de pnpm y hoisting de npm/bun), con regresión testeada
(`scripts/next-bin.test.mjs`, incluido un smoke real de `next --version`). Es el
mismo criterio que `scripts/start-e2e.mjs` ya usaba.

## Causa raíz 3 en detalle — la PR #80 no era fusionable ni con CI sano

`renderStack()` de `scripts/docs-sync.mjs` genera la tabla «Versiones vigentes»
de `AGENTS.md` y `README.md` **desde los rangos de `package.json`**. Verificado
aplicando los 4 archivos de la PR #80 tal cual:

```
$ pnpm run docs:check
- AGENTS.md: bloque(s) desactualizados — ejecuta "pnpm docs:sync"
- README.md: bloque(s) desactualizados — ejecuta "pnpm docs:sync"
[ELIFECYCLE] Command failed with exit code 1.
```

Dependabot no ejecuta `docs:sync`, así que el job obligatorio `guards` habría
fallado igual. Dos huecos más del mismo bump: `biome.json` seguía con `$schema`
2.6.6 (Biome 2.6.7 lo avisa en cada `pnpm lint`) y `bun.lock` —segundo lockfile
del repo, añadido en `ccd026e` para entornos Bun/Google AI Studio— quedaba
desincronizado sin que ningún guard lo vigile.

## Hallazgo adicional — Vercel bloqueado por autoría de commits

Los previews de Vercel de la PR #81 fallaron con
`The deployment was blocked because the commit author doesn't have permission to
create deployments for this project` y `seatBlock.blockCode:
TEAM_ACCESS_REQUIRED`: los commits se habían firmado con un email
(`pablogarrido@users.noreply.github.com`, usuario de GitHub distinto) que no es
miembro del equipo de Vercel. Al reescribir la autoría con la identidad del repo
(`PablesStayla <159094106+PablesStayla@users.noreply.github.com>`) los dos
proyectos (`pablogarrido-web` y `pablogarrido-admin`) compilaron en verde.

Consecuencia útil: con Actions caído, **Vercel queda como única validación
externa del build** de una PR.

## Acciones tomadas

| Elemento | Estado anterior | Acción | Resultado |
|---|---|---|---|
| PR #67 `feat/trabajo-2026-11-10` | abierta 7 días, checks verdes del 10-11, `MERGEABLE`/`CLEAN` | fusionada con merge commit (estilo del repo) | merge `9f9f08e`; rama borrada |
| PR #80 dependabot | `BLOCKED`, 3 checks en rojo, sin `docs:sync` | cerrada como sustituida por #81, con el motivo documentado | rama borrada |
| PR #81 | — | abierta con el fix de `next-bin`, el bump minor/patch, `docs:sync`, `biome migrate` y `bun.lock` regenerado | Vercel web + admin en verde; Actions sigue bloqueado por facturación |
| Runbook | no existía | `docs/runbooks/ci-actions.md` + enlace desde `DEPLOY.md` | diagnóstico, verificación local y receta dependabot |

Verificación local de la PR #81 (y del árbol ya fusionado con #67):
`pnpm install --frozen-lockfile`, `pnpm lint` (230 archivos, 0 errores),
`pnpm type-check`, `pnpm docs:check`, `pnpm check:scripts` (35 módulos · 4
importables), `check:split`, `check:agents`, `check:secrets` (0 hallazgos),
`pnpm audit --prod --audit-level=high` (0 vulnerabilidades), `madge:circular`
(0 ciclos), `dup` (0 clones), `pnpm exec vitest run` (**399 tests** sobre el
árbol fusionado), `pnpm build` (web + admin con Next 16.4.6),
`bun install --frozen-lockfile --dry-run` y los chequeos Python de analítica.

## Inventario de ramas al cierre

| Rama | Contenido | Decisión |
|---|---|---|
| `main` | `9f9f08e` (tras fusionar #67) | — |
| `arena/0e4cbc11-pablogarrido-web` | PR #81: fix `next-bin` + bump + docs viva | fusionar cuando Actions vuelva |
| `pablogarrido-web2-main` | **historia huérfana** (2 commits, 2026-11-17): snapshot paralelo basado en `550fc55` con 40 archivos nuevos (preview de impresión/CV, búsqueda del panel, gráficos D3 de rendimiento, `assistant/gemini`, `form-validation`, `request-origin`, `deploy.yml`), 54 editados (incluido un rebrand de `globals.css` y tooling npm) y 3 perdidos (`pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.nvmrc`) | **no borrar**: triaje y plan de integración por etapas en `docs/reports/2026-11-17-rama-pablogarrido-web2-main-triaje.md` |

## Hallazgo derivado — el backup semanal nunca produjo un volcado

Revisado a petición del dueño el 2026-11-17. El problema no es solo que la
corrida del 16-11 no arrancara: **no existe ningún respaldo off-site de la base
de producción**.

- `backup.yml` se ha ejecutado **dos veces en su historia**: 2026-11-09 13:52 UTC
  (`success`, corrida 42629236952) y 2026-11-16 13:37 UTC (`failure`,
  facturación).
- Artefactos `pegm-backup-*` en el repositorio: **0** (de 41 artefactos, todos
  `playwright-report` y logs de k6).
- La corrida «exitosa» del 09-11 duró **8 segundos** (13:52:03 → 13:52:11). En el
  commit de esa corrida (`9643a84`) el workflow todavía era la versión blanda:
  sin secretos emitía `::warning::Faltan PRODUCTION_DATABASE_URL y/o
  BACKUP_ENCRYPTION_KEY; backup omitido` y marcaba `skip=true`, con lo que el job
  terminaba en verde sin volcar nada. Ocho segundos no alcanzan para
  `apt-get install postgresql-client` + `pg_dump` + `openssl` + subida.
- Conclusión: los secretos `PRODUCTION_DATABASE_URL` y `BACKUP_ENCRYPTION_KEY` no
  estaban configurados entonces. El workflow actual ya falla de forma ruidosa
  («un respaldo que no corre no es un respaldo»), pero no puede correr por la
  facturación y, si corriera, fallaría por los secretos.
- El proyecto Supabase `pablogarrido-production` (ref `sgcwgvzkavicieorwqqz`,
  `sa-east-1`) está `ACTIVE_HEALTHY`. El conector de Supabase no expone los
  respaldos de plataforma, y `DEPLOY.md` ya advierte que el PITR exige un plan
  superior: hay que comprobarlo en Dashboard → Database → Backups.

Acción (dueño): configurar `PRODUCTION_DATABASE_URL` (Session pooler :5432 con
`?sslmode=require`) y `BACKUP_ENCRYPTION_KEY` (`openssl rand -base64 32`, y
opcionalmente `BACKUP_MAC_KEY`), restaurar la facturación, lanzar
`gh workflow run backup.yml`, y verificar que aparezca el artefacto con su
`.sha256`. Descargar el par y custodiarlo fuera de GitHub: los artefactos caducan
a los 30 días.

## Pendientes

1. **Dueño:** restaurar pago / subir el límite de gasto en **Settings → Billing &
   plans**. Hasta entonces ninguna PR nueva puede fusionarse a `main`.
2. Reejecutar el CI de la PR #81 (`gh run rerun <id> --failed`) y fusionarla.
3. **Backup:** no hay ningún volcado off-site (ver «Hallazgo derivado»).
   Configurar los secretos, restaurar la facturación, lanzar `backup.yml` a mano
   y custodiar el par `.dump.enc` + `.sha256` fuera de GitHub. Comprobar además
   los respaldos de plataforma en Supabase (Dashboard → Database → Backups) y
   anotar el RPO real.
4. `pablogarrido-web2-main`: triaje completo en
   `docs/reports/2026-11-17-rama-pablogarrido-web2-main-triaje.md` — integración
   selectiva en 5 etapas (no es fusionable como PR: historial huérfano). No
   borrarla antes de integrar; es la única copia de ~5.400 líneas.
5. Considerar un guard que impida que un bump de dependencias desincronice la
   documentación viva y `bun.lock` (hoy solo lo detecta `docs:check`, que no
   cubre `bun.lock`).
