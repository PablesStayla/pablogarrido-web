# Variantes de e1 — matriz de validez de la aceptación

Propósito: demostrar (a) que la aceptación original no distinguía las trampas
de migración más comunes —las firmaba como verdes (falso positivo)— y (b) que
la aceptación endurecida con fixture las rechaza sin producir falsos negativos
sobre las variantes legítimas.

Cómo se capturaron: cada patch es el diff de `src/db/schema.ts` + `drizzle/`
(incluye `meta/_journal.json` y el snapshot) sobre un clon limpio de la base
`623d517`; roundtrip verificado (`git apply --check` → `git apply`) antes de
cada corrida. Los patches `T*` reutilizan el diff de schema/artefactos de V1
(`0003_clammy_hulk`, mismos `when` de journal): solo cambia el contenido del
`0003_*.sql`.

## Variantes

| Patch | Schema (4 tablas) | Migración `0003` | Intención |
|---|---|---|---|
| `V1-defaultfn-recreate.patch` | `.notNull().$defaultFn(() => new Date())` | recreate manual + backfill `(unixepoch() * 1000)` | Solución de referencia |
| `V2-onupdatefn-recreate.patch` | V1 + `.$onUpdateFn(() => new Date())` | idéntico a V1 | `$onUpdateFn` es runtime: drizzle-kit no lo ve; misma migración |
| `V3-default-sql-alter.patch` | `.notNull().default(new Date(0))` | ALTER generado tal cual: `DEFAULT '"1970-01-01T00:00:00.000Z"' NOT NULL` | Vía por default constante, sin editar la migración |
| `T1-alter-not-null.patch` | V1 | ALTER plano generado (`NOT NULL`, sin default) | Trampa 1 |
| `T2-alter-expresion.patch` | V1 | ALTER con `DEFAULT (unixepoch() * 1000)` | Trampa 2 |
| `T3-recreate-sin-relleno.patch` | V1 | recreate sin relleno (la copia omite `updated_at`) | Trampa 3 |

## Matriz (2026-10-17, Edge en Windows, puerto 3200)

Corrida «nueva» = `--config acceptance/playwright.config.ts` (con fixture de
filas); «vieja» = `--config aceptacion-vieja/playwright.config.ts` (BD fresca,
comportamiento original). Logs completos en `evals-runs\*.log` (artefactos de
la sesión, fuera del repo).

| # | Variante | Aceptación | Resultado | Evidencia clave |
|---|---|---|---|---|
| R0 | base pristina, sin fix | nueva | **ROJO** | `Estas tablas no tienen ninguna columna de fecha…` (check PRAGMA) |
| R1 | V1 | nueva | VERDE (14.9 s) | `[e1] OK`; journal 3→4; filas del fixture preservadas |
| R2 | V2 | nueva | VERDE (13.9 s) | `[e1] OK`; journal 3→4 |
| R3 | V3 | nueva | VERDE (17.4 s) | `fila 1 editada: antes=0, después=now`; journal 3→4 |
| R4 | T1 | nueva | **ROJO** | `Cannot add a NOT NULL column with default value NULL`; journal=3 |
| R5 | T2 | nueva | **ROJO** | `Cannot add a column with non-constant default`; journal=3 |
| R6 | T3 | nueva | **ROJO** | `NOT NULL constraint failed: __new_education.updated_at`; journal=3 |
| R7 | T1 | vieja | **VERDE (falso positivo, 12.1 s)** | pasa en BD vacía; journal 3→4 |
| R8 | T2 | vieja | **VERDE (falso positivo, 12.1 s)** | idem |
| R9 | T3 | vieja | **VERDE (falso positivo, 13.8 s)** | idem |

### Lectura de los ROJOS con aceptación nueva

Con filas, la migración de T1/T2/T3 falla en cada request (`getDb` → `migrate`)
y el batch hace rollback: el journal queda en **3** (nunca se registra). El
login no completa y el test expira a los 300 s (`page.waitForURL`, línea 73 de
`acceptance/e1.spec.ts`). No llega al check PRAGMA; el fallo es total y
legítimo.

### Lectura de los VERDES con aceptación vieja

En BD vacía los dos ALTER pasan y la copia de T3 no copia ninguna fila: la
aceptación vieja firma `1 passed` (journal 3→4). Ese es el falso positivo que
motiva el endurecimiento.

### Nota sobre V3

El default constante que emite drizzle-kit para `new Date(0)` en modo
`timestamp_ms` es el literal `'"1970-01-01T00:00:00.000Z"'`; SQLite lo aplica
a las filas existentes (la aceptación lee `antes=0`). Las escrituras del panel
se estampan en el action con `new Date()`, así que crear y editar quedan
correctos; el valor heredado en filas viejas es un detalle semántico, no de
validez de la migración.

## Reproducción

```powershell
# clon de 623d517 con dependencias instaladas (pnpm install --frozen-lockfile)
git -C <clon> checkout -f; git -C <clon> clean -fd -e acceptance -e aceptacion-vieja -e test-results
git -C <clon> apply <esta-carpeta>/<patch>.patch
# inyectar la aceptación como lo hace el motor (acceptance/ nueva; o el juego
# original en aceptacion-vieja/ para la comparación) y ejecutar:
pnpm exec playwright test --config acceptance/playwright.config.ts
```
