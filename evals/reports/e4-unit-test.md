# Informe del experimento `e4-unit-test`

- Tarea: —
- Base: `abb4947ce15c8f480ec0a30058552e8af13ff296`
- Agente: `—` — · modelo `—`
- Corridas registradas: 0
- Baseline sobre la base pristine: gates 7/7

## Resultados por corrida

Sin corridas registradas todavía.

## Baseline (sin agente)

| gate | resultado | duración (s) |
|---|---|---|
| `pnpm lint` | pass | 1.4 |
| `pnpm type-check` | pass | 1.6 |
| `pnpm test` | pass | 9.8 |
| `pnpm docs:check` | pass | 0.6 |
| `pnpm check:agents` | pass | 0.6 |
| `pnpm build` | pass | 28.7 |
| `pnpm test:e2e` | pass | 48.4 |

## Narrativa

—

## Comparación entre corridas

—

## Limitaciones

- Evidencia ilustrativa del escenario: pocas corridas no establecen un nivel general del agente ni del proveedor.
- El comportamiento depende de las versiones de CLI y modelo registradas; cambios de plataforma pueden alterarlo sin aviso.
- El costo proviene de la salida del CLI y puede diferir de la facturación real.
- La aceptación se inyecta después de la corrida y solo está garantizada como oculta cuando la base no contiene sus archivos (verificar por tarea).
- Un nivel A/B/D combina aceptación y gates sobre el repo resultante; no mide calidad general del código producido.
- El estado (`passed`…) describe la ejecución completa (agente, gates y aceptación); no mide calidad fuera del escenario.
- En corridas reanudadas el diff es acumulativo (incluye el trabajo previo del mismo clon).
