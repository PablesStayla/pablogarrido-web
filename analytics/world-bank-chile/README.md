# Caso 02 — Exportaciones de menas y metales de Chile (datos públicos)

**Este proyecto utiliza datos reales de fuente pública**, no datos de procesos de planta ni
resultados de experimentación industrial.

**Fuente:** World Bank, World Development Indicators (WDI),
indicador `TX.VAL.MMTL.ZS.UN` — *Ores and metals exports (% of merchandise exports)*.
Origen estadístico: UN Comtrade / WITS / estimaciones del Banco Mundial.
Licencia: **CC BY 4.0**, atribución al Banco Mundial y al origen estadístico.
URL: https://data.worldbank.org/indicator/TX.VAL.MMTL.ZS.UN?locations=CL
API oficial: https://api.worldbank.org/v2/country/CHL/indicator/TX.VAL.MMTL.ZS.UN?format=json&date=2000:2025&per_page=100

## Qué demuestra

- Ingesta de un **servicio HTTP externo**, con caché diaria y timeout.
- Limpieza de registros nulos y validaciones de año, porcentaje y números finitos.
- Transformación de una fuente externa en una serie histórica tipada.
- Dashboard accesible con selector de período y métricas.
- Cálculo de cambios año a año en **puntos porcentuales** sin inventar años faltantes.
- Media móvil de tres años con restricción de continuidad y un **backtest de ventana
  creciente** sin filtrar el año de prueba al entrenamiento.
- Comparación contra referencia trivial (valor del año anterior) con MAE.
- Pruebas unitarias que no dependen de Internet ni inventan resultados.
- Ejemplo de consulta Power Query M para importar el mismo indicador a Power BI.

## Hipótesis y límites

- **No es cobre exclusivamente:** incluye menas y metales de diversas clases de productos.
- El indicador es una participación en **valor exportado**, no producción, tonelaje,
  recuperación, calidad ni cotizaciones del cobre.
- Las series pueden revisarse retrospectivamente por el Banco Mundial.
- Un promedio de tres años no es un sistema predictivo validado. Los resultados de
  la comparación retrospectiva miden la capacidad del modelo **en esos años**, no
  su capacidad para anticipar factores externos, cambios de demanda o precios.
- El sitio muestra un error explícito cuando la API falla, en lugar de crear valores
  sintéticos y atribuirlos a la fuente.
- El intervalo de datos consultado queda fijo en 2000–2025 a propósito para que
  las pruebas y la representación tengan un horizonte temporal acotado. Ampliar
  el intervalo requiere actualizar la consulta.
- El sitio y su código son la evidencia; el modelo de Power BI es una guía de
  importación, **no se declara un archivo PBIX probado**.

## Cómo verificar

1. Visitar `/indicadores-mineros` en el despliegue del sitio.
2. Comprobar que el último año proviene de la API, sin valores embebidos en React.
3. Usar los selectores para cambiar año inicial y mostrar cambio interanual.
4. Revisar `src/lib/mining-wdi.ts` y las pruebas `src/lib/mining-wdi.test.ts`.
5. Ver `analytics/world-bank-chile/power-query.m` para recrear la importación en Power BI.

## Atribución

Data from World Bank World Development Indicators, licensed under CC BY 4.0.
Based on UN Comtrade, WITS and World Bank staff estimates.
