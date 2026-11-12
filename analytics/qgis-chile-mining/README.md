# Caso 03 — Cartografía minera de Chile (SIG)

**Capas públicas con datos de dominio público y geolocalización aproximada.**
Este caso no utiliza datos de plantas, concesiones ni catastros oficiales.

**Fuentes:**

- Límite de Chile continental: **Natural Earth 50m Admin 0** (dominio público),
  obtenido vía el paquete npm `world-atlas@2.0.2` (`countries-50m.json`, ISO 152).
  URL de referencia: https://www.naturalearthdata.com/ — licencia: dominio público,
  sin requisitos de atribución (se agradece).
- Faenas: 14 faenas de cobre con **coordenadas aproximadas del distrito (±10 km)**,
  recopiladas de literatura y fuentes públicas. **No** proceden de Sernageomin ni
  Cochilco y no deben usarse para decisiones operativas, legales o de inversión.

## Qué demuestra

- Descarga y filtrado de una geometría real (Chile) desde una fuente abierta.
- Recorte a **Chile continental**: se excluyen los polígonos cuya envolvente no
  intersecte la ventana longitud [−75.6, −66] / latitud [−56, −17] (quedan fuera
  Isla de Pascua, Juan Fernández y el Territorio Chileno Antártico), para que el
  encuadre sea útil.
- Generación reproducible de los artefactos: `scripts/prepare-cartografia-minera.mjs`
  (`--write` regenera, `--check` verifica que no haya desfase).
- Publicación de las mismas capas como **descargas para QGIS** (`/demos/cartografia-minera/`)
  con guía paso a paso: carga de CSV/GeoJSON, CRS EPSG:4326, simbología categórica
  y composición de impresión.
- Renderizado interactivo en el sitio con **SVG + d3-geo** (proyección Mercator
  ajustada con `fitExtent`), sin teselas, tiles ni servicios de mapas de terceros;
  el CSP del sitio no requiere cambios (`connect-src 'self'`).

## Cómo verificar

1. Visitar `/casos/cartografia-minera`.
2. Descargar `yacimientos.geojson` y `yacimientos.csv`; abrirlos en QGIS con la
   guía `README.md` de la misma carpeta.
3. `node scripts/prepare-cartografia-minera.mjs --check` debe terminar sin
   diferencias (requiere `pnpm install` previo; usa `world-atlas` local).
4. `pnpm vitest run src/lib/cartografia-minera.test.ts` valida la integridad de
   la capa (ids únicos, ventana continental, operadores válidos, formato de
   coordenadas y límites del MultiPolygon).

## Hipótesis y límites

- Coordenadas aproximadas (±10 km), suficientes para un mapa temático, **no**
  para localizar infraestructura, accesos o límites de propiedad.
- El método y el operador reflejan la situación general conocida al momento de
  redactar; la operación minera cambia (p. ej., Chuquicamata pasó a explotación
  subterránea manteniendo el rajo).
- Los límites de Chile corresponden a la representación de Natural Earth; no son
  cartografía oficial ni implican posición política alguna.
- El mapa no muestra producción, reservas, costos ni conflictos; añadir esas
  capas exigiría fuentes oficiales (Sernageomin/Cochilco) y sus licencias.
- El renderizado del sitio no usa teselas externas ni requiere red: las dos capas
  (~45 KB comprimibles) viajan con el bundle.
