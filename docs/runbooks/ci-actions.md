# Runbook — CI/Actions en rojo (o sin ejecutar)

> Cubre los checks obligatorios de `main` (`build`, `e2e`, `guards`) y los cuatro
> workflows programados (`uptime.yml`, `lighthouse.yml`, `load-assistant.yml`,
> `backup.yml`). Para caídas del sitio o del panel, ver `incidente.md`.

## Detección

- PR bloqueada con `mergeStateStatus: BLOCKED` y los tres checks en `FAILURE`.
- Checks en rojo **en `main`** justo después de un push (no es un defecto del cambio).
- Workflows programados en `failure` sin cambios de código: la señal más clara es
  que fallen **todos a la vez** y en jobs distintos.

## Diagnóstico (5 min)

Los logs no siempre se pueden descargar (`gh run view --log-failed` devuelve `EOF`
cuando la corrida ni siquiera arrancó). La causa real está en las **anotaciones**
del check-run:

```bash
gh api repos/PablesStayla/pablogarrido-web/actions/runs/<RUN_ID>/jobs \
  --jq '.jobs[].id' \
| while read -r job; do
    gh api "repos/PablesStayla/pablogarrido-web/check-runs/$job/annotations" \
      --jq '.[] | select(.annotation_level=="failure") | .message'
  done
```

### Causa raíz 1 — Facturación / límite de gasto de Actions

Mensaje literal en la anotación:

> `The job was not started because recent account payments have failed or your
> spending limit needs to be increased. Please check the 'Billing & plans'
> section in your settings`

Ningún job llega a ejecutarse: no hay logs, solo la anotación. **No es un
problema de código** y ningún cambio en el repo lo arregla.

Pasos:

1. GitHub → **Settings → Billing & plans**: método de pago vigente y
   **Actions minutes / spending limit**.
2. Restaurar el pago o subir el límite; la ejecución se reanuda sola en el
   siguiente evento (push, schedule) o a mano:
   `gh run rerun <RUN_ID> --failed`.
3. Mientras dure la caída, **no fusionar nada a `main`**: el ruleset
   `Proteccion Rama Principal` exige `build`, `e2e` y `guards`, y declara
   `current_user_can_bypass: never`. Un check que nunca corrió no es un check
   verde.
4. Comprobar el efecto colateral grave: `backup.yml` (backup semanal de
   Supabase) tampoco corre. Si el hueco supera 7 días, lanzar backup manual
   desde Supabase y anotar el RPO real; restauración en `restore.md`.

### Causa raíz 2 — Rotura verdadera del repo

Si las anotaciones no mencionan facturación, reproducir el CI en local (tabla de
abajo) y tratarlo como defecto de código. Precedente: ver
`docs/reports/2026-11-17-ci-caido-facturacion-actions.md` (la caída de Actions
dejó entrar a `main` un PR que rompía `pnpm dev`, `pnpm build` y `pnpm start`).

## Verificación local equivalente al CI

Sin Postgres local, las suites `*.db.test.ts` y la E2E quedan omitidas; el resto
cubre los mismos pasos que los jobs `build` y `guards`:

```bash
pnpm install --frozen-lockfile
pnpm audit --prod --audit-level=high
pnpm lint
pnpm run madge:circular
pnpm run dup
pnpm docs:check
pnpm exec vitest run --coverage          # + TEST_DATABASE_URL si hay Postgres
pnpm run type-check
AUTH_SECRET=local-only NEXT_PUBLIC_SITE_URL=https://example.vercel.app pnpm run build
pnpm run check:split && pnpm run check:agents && pnpm run check:scripts && pnpm run check:secrets
python3 analytics/industrial/pipeline.py --check
python3 -m unittest discover -s analytics/industrial -p "test_*.py"
```

E2E (job `e2e`): requiere Postgres local `pegm_e2e` y Chromium
(`pnpm exec playwright install --with-deps chromium`); en sandboxes sin CDN,
definir `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Vercel como señal alternativa

Los deploys de Vercel **no** dependen de Actions: si Vercel compila la PR, hay
una validación externa real del build aunque el CI esté ciego. Dos trampas:

- `Deployment was blocked` + `seatBlock.blockCode: TEAM_ACCESS_REQUIRED`: el
  **autor del commit** no pertenece al equipo de Vercel. Ocurre al commitear con
  un email distinto del dueño; usar
  `PablesStayla <159094106+PablesStayla@users.noreply.github.com>` (la identidad
  que ya trae el repo) y reescribir la autoría antes de empujar.
- Los checks de Vercel no sustituyen a `guards` (docs viva, secretos, aislamiento
  web/admin, analítica Python): esos solo corren en Actions.

## Dependabot con CI caído

- Una PR de dependabot con checks en rojo por facturación queda `BLOCKED` y no se
  puede fusionar; reejecutar no ayuda hasta restaurar el pago.
- Si el bump toca rangos de `package.json`, **rompe `pnpm docs:check`**: la tabla
  «Versiones vigentes» de `AGENTS.md` y `README.md` se genera desde esos rangos y
  dependabot no ejecuta `pnpm docs:sync`. Tampoco regenera `bun.lock` (segundo
  lockfile del repo, para entornos Bun/Google AI Studio) ni migra el `$schema` de
  `biome.json`.
- Receta: tomar el bump en una rama propia y añadir `pnpm docs:sync`,
  `bun install --lockfile-only` y `pnpm exec biome migrate --write`; cerrar la PR
  de dependabot como sustituida.

## Cierre

- Anotar en la PR o en `docs/reports/` la causa, la ventana de la caída y qué
  entró a `main` sin validar.
- No declarar resuelto sin una corrida de CI verde posterior a la restauración.
