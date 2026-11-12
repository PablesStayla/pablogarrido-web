#!/usr/bin/env node
/**
 * Prepara la capa de Chile para el caso «Cartografía minera».
 *
 * Fuente: Natural Earth (dominio público), vía el paquete `world-atlas@2.0.2`
 * (`countries-50m.json`, ISO 152 = Chile). Se recorta a Chile continental
 * (se excluyen Isla de Pascua, Juan Fernández y el Territorio Chileno Antártico,
 * que desbordarian cualquier encuadre útil para este caso) y se redondean las
 * coordenadas a 4 decimales (~10 m).
 *
 * Salidas versionadas en el repo:
 *   - src/lib/cartografia-minera.chile.json   (consumida por el sitio)
 *   - public/demos/cartografia-minera/chile.geojson
 *   - public/demos/cartografia-minera/yacimientos.geojson  (copia del JSON curado)
 *   - public/demos/cartografia-minera/yacimientos.csv      (generada desde el JSON curado)
 *
 * Uso:
 *   node scripts/prepare-cartografia-minera.mjs          # solo verifica (no escribe)
 *   node scripts/prepare-cartografia-minera.mjs --write  # regenera y sincroniza
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { feature } from "topojson-client";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const write = process.argv.includes("--write");

const require = createRequire(import.meta.url);
const worldAtlasPath = require.resolve("world-atlas/countries-50m.json");

/** Ventana geográfica de Chile continental (excluye islas oceánicas y Antártica). */
const LON_MIN = -75.6;
const LON_MAX = -66.0;
const LAT_MIN = -56.0;
const LAT_MAX = -17.0;
const DECIMALS = 4;

const round = (value) => Number(value.toFixed(DECIMALS));

function ringBbox(ring) {
  const bbox = { lonMin: Infinity, lonMax: -Infinity, latMin: Infinity, latMax: -Infinity };
  for (const [lon, lat] of ring) {
    if (lon < bbox.lonMin) bbox.lonMin = lon;
    if (lon > bbox.lonMax) bbox.lonMax = lon;
    if (lat < bbox.latMin) bbox.latMin = lat;
    if (lat > bbox.latMax) bbox.latMax = lat;
  }
  return bbox;
}

function polygonInWindow(polygon) {
  const outer = ringBbox(polygon[0]);
  return (
    outer.lonMax >= LON_MIN &&
    outer.lonMin <= LON_MAX &&
    outer.latMax >= LAT_MIN &&
    outer.latMin <= LAT_MAX
  );
}

function roundPosition(position) {
  return [round(position[0]), round(position[1])];
}

function roundPolygon(polygon) {
  return polygon.map((ring) => ring.map(roundPosition));
}

function buildChileFeature() {
  const topology = JSON.parse(readFileSync(worldAtlasPath, "utf8"));
  const geo = feature(topology, topology.objects.countries);
  const features = geo.type === "FeatureCollection" ? geo.features : [geo];
  const chile = features.find((item) => String(item.id) === "152");
  if (!chile) {
    throw new Error(
      "No se encontró la geometría de Chile (id 152) en world-atlas countries-50m.json",
    );
  }
  const polygons =
    chile.geometry.type === "Polygon" ? [chile.geometry.coordinates] : chile.geometry.coordinates;
  const kept = polygons.filter(polygonInWindow).map(roundPolygon);
  if (kept.length === 0) {
    throw new Error("El recorte dejó a Chile sin geometrías; revise la ventana geográfica");
  }
  return {
    type: "Feature",
    properties: {
      name: "Chile continental",
      source: "Natural Earth 50m (dominio público) vía world-atlas@2.0.2",
      note: "Recorte a Chile continental: excluye Isla de Pascua, Juan Fernández y el Territorio Chileno Antártico. Límites según Natural Earth; no es cartografía oficial.",
    },
    geometry: { type: "MultiPolygon", coordinates: kept },
  };
}

function csvEscape(value) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function buildYacimientosCsv(collection) {
  const header = "nombre;region;commodity;metodo;operador;longitud_x;latitud_y";
  const rows = collection.features.map(({ properties: p, geometry }) =>
    [
      p.name,
      p.region,
      p.commodity,
      p.method,
      p.operator,
      geometry.coordinates[0],
      geometry.coordinates[1],
    ]
      .map(csvEscape)
      .join(";"),
  );
  return `${[header, ...rows].join("\n")}\n`;
}

const yacimientosPath = path.join(root, "src/lib/cartografia-minera.yacimientos.json");
const chilePath = path.join(root, "src/lib/cartografia-minera.chile.json");
// El repo publica los activos en dos copias idénticas (public/ y apps/web/public/);
// scripts/check-monorepo.mjs exige que estén sincronizadas.
const demoDirs = [
  path.join(root, "public/demos/cartografia-minera"),
  path.join(root, "apps/web/public/demos/cartografia-minera"),
];

const outputs = new Map();
const chile = buildChileFeature();
outputs.set(chilePath, `${JSON.stringify(chile)}\n`);

const yacimientosRaw = readFileSync(yacimientosPath, "utf8");
const yacimientos = JSON.parse(yacimientosRaw);

for (const demoDir of demoDirs) {
  outputs.set(path.join(demoDir, "chile.geojson"), `${JSON.stringify(chile, null, 2)}\n`);
  outputs.set(
    path.join(demoDir, "yacimientos.geojson"),
    `${JSON.stringify(yacimientos, null, 2)}\n`,
  );
  outputs.set(path.join(demoDir, "yacimientos.csv"), buildYacimientosCsv(yacimientos));
}
// README de la carpeta demo: fuente editable en public/, sincronizada a apps/web/public/.
const demoReadme = path.join(root, "public/demos/cartografia-minera/README.md");
if (!existsSync(demoReadme)) {
  console.error("falta public/demos/cartografia-minera/README.md");
  process.exit(1);
}
outputs.set(
  path.join(root, "apps/web/public/demos/cartografia-minera/README.md"),
  readFileSync(demoReadme, "utf8"),
);

const drift = [];
for (const [filePath, content] of outputs) {
  const current = existsSync(filePath) ? readFileSync(filePath, "utf8") : null;
  if (current === content) continue;
  if (!write) {
    drift.push(path.relative(root, filePath));
    continue;
  }
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, "utf8");
  console.log(
    `escrito ${path.relative(root, filePath)} (${(content.length / 1024).toFixed(1)} KB)`,
  );
}

if (!write) {
  if (drift.length > 0) {
    console.error(
      `Capas desactualizadas: ${drift.join(", ")}. Ejecute con --write para regenerar.`,
    );
    process.exit(1);
  }
  const kb = (outputs.get(chilePath).length / 1024).toFixed(1);
  console.log(
    `cartografía minera verificada (chile.json ${kb} KB; ${yacimientos.features.length} faenas)`,
  );
}
