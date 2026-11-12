# Capas para QGIS — Cartografía minera de Chile

Archivos publicados por el sitio para reproducir el mapa del caso
`/casos/cartografia-minera` en **QGIS Desktop** o cualquier SIG.

## Archivos

| Archivo | Contenido | Origen |
| --- | --- | --- |
| `chile.geojson` | Polígonos de Chile continental (MultiPolygon) | Natural Earth 50m (dominio público), recortado a Chile continental vía `world-atlas@2.0.2` |
| `yacimientos.geojson` | 14 faenas de cobre (puntos) | Elaboración propia: coordenadas aproximadas del distrito (±10 km) |
| `yacimientos.csv` | Las mismas faenas en CSV (separador `;`, EPSG:4326) | Generada desde `yacimientos.geojson` |

## CRS

Las geometrías están en **WGS 84 / EPSG:4326** (longitud X, latitud Y).
En QGIS, usar el proyecto en EPSG:4326 o reproyectar a **EPSG:3857** (web) o
**EPSG:32719** (UTM 19S, para faenas del centro-norte de Chile) según el uso.

## Reproducir el mapa en QGIS (10–15 min)

1. **Nuevo proyecto** → Propiedades del proyecto → CRS del proyecto: `EPSG:4326`.
2. **Capa → Añadir capa vectorial** → seleccionar `chile.geojson`.
3. **Capa → Añadir capa delimitada por texto…** → seleccionar `yacimientos.csv`,
   formato CSV con separador `;`, campos X = `longitud_x`, Y = `latitud_y`,
   CRS `EPSG:4326`. (También sirve `yacimientos.geojson`.)
4. **Simbología**: categorizar `yacimientos` por el campo `operator`
   (Codelco / Privada), p. ej. acento cobre para Codelco y tinta oscura para privadas.
5. **Etiquetas**: activar etiquetas con el campo `name`, halo claro para legibilidad.
6. **Composición de impresión** (Proyecto → Nueva composición): tamaño A4 vertical,
   título «Faenas de cobre de Chile», leyenda, nota de fuentes y norte. Exportar a
   PNG/PDF.
7. (Opcional) Añadir mapa base OSM con el complemento *QuickMapServices*.

Notas: el sitio publica una versión interactiva del mismo resultado con SVG y
`d3-geo`, **sin teselas ni servicios externos**. Los puntos son aproximados;
para geometría oficial usar Sernageomin (concesiones y yacimientos) y Cochilco.

## Licencia y atribución

- `chile.geojson`: Natural Earth, dominio público. Atribución: *Made with Natural Earth (naturalearthdata.com)*.
- `yacimientos.*`: datos ilustrativos elaborados para el sitio; úsalos libremente citando la fuente («pablogarrido.cl — cartografía minera ilustrativa»).
- No hay datos personales en este conjunto.
