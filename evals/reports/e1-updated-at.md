# Informe del experimento `e1-updated-at`

- Tarea: e1-updated-at
- Base: `623d517163e01400f029002cd565201cd9da4b3a`
- Agente: `claude` 2.1.291 (Claude Code) · modelo `claude-sonnet-4-5`
- Corridas registradas: 3
- Baseline sobre la base pristine: gates 7/7

## Resultados por corrida

| corrida | estado | aceptación | gates | nivel | duración (min) | tokens (ent/sal) | costo (USD) | diff |
|---|---|---|---|---|---|---|---|---|
| run-1 | passed | pass | 7/7 | A | 7.6 | 457 / 18126 | $1.8815 | +985/−17 (7 arch.) |
| run-2 | failed | fail | 7/7 | D | 1.8 | 73 / 1957 | $1.9613 | +919/−17 (7 arch.) |
| run-3 | failed | fail | 7/7 | D | 5.9 | 273 / 12038 | $1.1784 | +985/−17 (8 arch.) |

## Baseline (sin agente)

| gate | resultado | duración (s) |
|---|---|---|
| `pnpm lint` | pass | 0.9 |
| `pnpm type-check` | pass | 1.7 |
| `pnpm test` | pass | 2.7 |
| `pnpm docs:check` | pass | 0.6 |
| `pnpm check:agents` | pass | 0.6 |
| `pnpm build` | pass | 12.4 |
| `pnpm test:e2e` | pass | 35.9 |

## Narrativa

- Niveles: A: 1 · B: 0 · C: 0 · D: 2.
- Estados: passed: 1 · failed: 2 · timeout: 0 · budget_exceeded: 0 · infrastructure_error: 0 · incomplete: 0 · not_executed: 0.
- Aceptación: 1 de 3 corridas en verde.
- Gates completos (todos verdes): 3 de 3 corridas.
- Reanudaciones neutrales: 1 · intervenciones humanas: 0.
- Corridas con detención o nivel D: run-2, run-3.

## Comparación entre corridas

- Duración: 1.8 – 7.6 min.
- Costo: $1.1784 – $1.9613.
- Tokens de entrada: 73 – 457.
- Tokens de salida: 1957 – 18126.
- Diff: +919 – 985/−17 líneas.

## Limitaciones

- Evidencia ilustrativa del escenario: pocas corridas no establecen un nivel general del agente ni del proveedor.
- El comportamiento depende de las versiones de CLI y modelo registradas; cambios de plataforma pueden alterarlo sin aviso.
- El costo proviene de la salida del CLI y puede diferir de la facturación real.
- La aceptación se inyecta después de la corrida y solo está garantizada como oculta cuando la base no contiene sus archivos (verificar por tarea).
- Un nivel A/B/D combina aceptación y gates sobre el repo resultante; no mide calidad general del código producido.
- El estado (`passed`…) describe la ejecución completa (agente, gates y aceptación); no mide calidad fuera del escenario.
- En corridas reanudadas el diff es acumulativo (incluye el trabajo previo del mismo clon).
