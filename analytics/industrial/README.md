# Caso de estudio: Analítica de procesos industriales

**Demostración técnica, no experiencia industrial acreditada.** Esta planta, las
mediciones, la anomalía y los indicadores son **100 % sintéticos**. No son datos
de CODELCO, FONDECYT, clientes ni de una operación real.

## Pregunta de ingeniería

¿Cómo calcular indicadores metalúrgicos auditables por turno y detectar errores
de captura antes de construir un tablero de decisiones?

## Flujo reproducible

1. **Generación:** 21 días × 3 turnos (63 filas) con fórmulas deterministas.
2. **Validación:** campos obligatorios, leyes compatibles, caudales y potencias
   físicamente razonables; rechazo explícito de registros inválidos.
3. **Cálculo:** recuperación de Cu con fórmula de dos productos
   `R = 100 c(f-t) / [f(c-t)]`, energía `kWh/t = kW / (t/h)`, y agua
   específica `m³/t = (m³/h)/(t/h)`.
4. **SQL:** almacenamiento temporal SQLite con clave primaria (fecha, turno),
   conteos y agregaciones diarias mediante `GROUP BY` y `AVG`.
5. **Salida:** JSON versionado consumido por React en
   `/laboratorio#analitica`, filtros de turno y métricas, alertas y notas de
   calidad. La visualización no simula datos adicionales.
6. **Pruebas:** reproducibilidad, límites físicos, duplicados y casos inválidos.

Para ejecutar localmente desde la raíz del repositorio:

```bash
python3 analytics/industrial/pipeline.py --check
python3 -m unittest discover -s analytics/industrial -p "test_*.py"
# Sin instalar dependencias extra: cargar el CSV descargable
python3 analytics/industrial/pipeline.py --csv analytics/industrial/datos_sinteticos.csv
# Solo al cambiar la fuente o el pipeline:
python3 analytics/industrial/pipeline.py --write
```

El archivo `pipeline.py` también se ofrece públicamente en
`/demos/analitica-industrial/pipeline.py` junto al CSV, para ejecutar
`python3 pipeline.py --csv datos_sinteticos.csv` desde una misma carpeta.

El comando `--write` actualiza
`analytics/industrial/datos_sinteticos.csv` y
`src/lib/industrial-demo.json`. `--check` verifica que el JSON publicado
coincide con el cálculo. No utiliza paquetes Python externos.

## Control de calidad intencional

- El día 05-09-2026, turno B, tiene un dato de agua faltante. Se excluye
  (no se imputa de forma opaca) y se explica su descarte.
- El día 11-09-2026, turno C, tiene una potencia de 9.600 kW. Se conserva
  como alerta demostrativa, no se interpreta como incidente real.
- Las medias son **medias simples**, no promedios ponderados por tonelaje.
- El algoritmo de recuperación es válido solo bajo las hipótesis de balance
  de dos productos; no se está contrastando con un laboratorio real.
- Con datos generados no se puede demostrar causalidad ni un ahorro medido.

## Qué evidencia y qué no

**Sí:** lógica de ingeniería, transformación Python, SQL real, integración
con frontend React, validaciones, documentación y pruebas automatizadas.

**No:** experiencia profesional como Data Engineer, resultados de una planta
real, despliegue de pipelines productivos, uso real de Power BI o cloud.
El caso no se debe presentar como una mejora operativa conseguida.

Próximas iteraciones: carga de CSV de usuario con validación, análisis de
sensibilidad y dataset público con licencia compatible.
