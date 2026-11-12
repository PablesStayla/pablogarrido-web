#!/usr/bin/env node
/**
 * Verificación de humo post-deploy.
 *
 *   node scripts/verify-deploy.mjs https://tu-dominio.cl
 *
 * Comprueba que el sitio desplegado esté sano: páginas públicas, imagen OG,
 * sitemap, robots.txt, JSON-LD, protección del panel y headers de seguridad.
 * Sale con código 1 si algo falla. Solo usa fetch (Node 18+).
 */

const url = process.argv[2];
if (!url) {
  console.error("Uso: node scripts/verify-deploy.mjs https://tu-dominio.cl");
  process.exit(1);
}
let base;
try {
  const parsed = new URL(url);
  if (
    !["https:", "http:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    parsed.pathname !== "/"
  ) {
    throw new Error("se requiere una URL raíz HTTP(S), sin credenciales, ruta ni parámetros");
  }
  base = parsed.origin;
} catch (error) {
  console.error(`URL inválida: ${error.message}`);
  process.exit(1);
}

const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
const fallo = (msg) => console.log(`  \x1b[31m✗\x1b[0m ${msg}`);

let errores = 0;

async function pedir(ruta, { redirect = "follow" } = {}) {
  const respuesta = await fetch(`${base}${ruta}`, {
    redirect,
    signal: AbortSignal.timeout(15000),
  });
  return respuesta;
}

async function comprobar(nombre, fn) {
  try {
    const resultado = await fn();
    if (resultado === true) ok(nombre);
    else {
      fallo(`${nombre} → ${resultado}`);
      errores++;
    }
  } catch (error) {
    fallo(`${nombre} → ${error.message}`);
    errores++;
  }
}

console.log(`\nVerificando ${base} …\n`);

await comprobar("Portada responde 200", async () => {
  const r = await pedir("/");
  if (r.status !== 200) return `HTTP ${r.status}`;
  const html = await r.text();
  return html.includes("Ingeniero Civil Metalúrgico") ? true : "falta el contenido esperado";
});

for (const ruta of [
  "/en",
  "/cv",
  "/proyectos",
  "/laboratorio",
  "/casos/analitica-industrial",
  "/casos/cartografia-minera",
  "/indicadores-mineros",
  "/cv-pablo-garrido.pdf",
  "/llms.txt",
]) {
  await comprobar(`${ruta} responde 200`, async () => {
    const r = await pedir(ruta);
    return r.status === 200 ? true : `HTTP ${r.status}`;
  });
}

await comprobar("Caso industrial identifica datos sintéticos", async () => {
  const r = await pedir("/casos/analitica-industrial");
  if (r.status !== 200) return `HTTP ${r.status}`;
  const html = await r.text();
  return html.includes("100 % sintética") && html.includes("De datos operacionales")
    ? true
    : "falta procedencia o título del caso";
});

await comprobar("Caso de cartografía declara procedencia y aproximación", async () => {
  const r = await pedir("/casos/cartografia-minera");
  if (r.status !== 200) return `HTTP ${r.status}`;
  const html = await r.text();
  return html.includes("Natural Earth") && html.includes("±10 km")
    ? true
    : "falta la procedencia o la nota de aproximación";
});

await comprobar("Caso de datos abiertos atribuye fuente oficial", async () => {
  const r = await pedir("/indicadores-mineros");
  if (r.status !== 200) return `HTTP ${r.status}`;
  const html = await r.text();
  return html.includes("Banco Mundial") && html.includes("TX.VAL.MMTL.ZS.UN")
    ? true
    : "no se encontró la atribución del Banco Mundial";
});

for (const ruta of [
  "/demos/analitica-industrial/datos_sinteticos.csv",
  "/demos/analitica-industrial/pipeline.py",
  "/demos/datos-mineros/power-query.m",
  "/demos/cartografia-minera/chile.geojson",
  "/demos/cartografia-minera/yacimientos.geojson",
  "/demos/cartografia-minera/yacimientos.csv",
  "/demos/cartografia-minera/README.md",
]) {
  await comprobar(`Artefacto público ${ruta} disponible`, async () => {
    const r = await pedir(ruta);
    return r.status === 200 ? true : `HTTP ${r.status}`;
  });
}

await comprobar("Imagen Open Graph se genera", async () => {
  const r = await pedir("/opengraph-image");
  if (r.status !== 200) return `HTTP ${r.status}`;
  const tipo = r.headers.get("content-type") ?? "";
  return tipo.startsWith("image/") ? true : `content-type inesperado: ${tipo}`;
});

await comprobar("JSON-LD (schema.org) presente", async () => {
  const html = await (await pedir("/")).text();
  return html.includes('"@type":"Person"') ? true : "no se encontró el bloque Person";
});

await comprobar("Sitemap lista las rutas públicas", async () => {
  const xml = await (await pedir("/sitemap.xml")).text();
  const rutas = [
    "",
    "/en",
    "/cv",
    "/proyectos",
    "/laboratorio",
    "/casos/analitica-industrial",
    "/casos/cartografia-minera",
    "/indicadores-mineros",
  ];
  const faltan = rutas.filter((r) => !xml.includes(`${base}${r}<`));
  return faltan.length === 0 ? true : `faltan: ${faltan.join(", ")}`;
});

await comprobar("robots.txt bloquea /admin y anuncia sitemap", async () => {
  const txt = await (await pedir("/robots.txt")).text();
  if (!txt.includes("Disallow: /admin")) return "no bloquea /admin";
  return txt.includes("Sitemap:") ? true : "no referencia el sitemap";
});

await comprobar("La web no publica /admin", async () => {
  const r = await pedir("/admin", { redirect: "manual" });
  return r.status === 404 ? true : `esperado 404, recibido HTTP ${r.status}`;
});

await comprobar("Headers de seguridad activos", async () => {
  const r = await pedir("/");
  const faltan = [
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
    "content-security-policy",
  ].filter((h) => !r.headers.get(h));
  return faltan.length === 0 ? true : `sin headers: ${faltan.join(", ")}`;
});

console.log(
  errores === 0
    ? "\n\x1b[32mTodo en orden — deploy verificado.\x1b[0m\n"
    : `\n\x1b[31m${errores} comprobación(es) fallaron.\x1b[0m\n`,
);
process.exit(errores === 0 ? 0 : 1);
