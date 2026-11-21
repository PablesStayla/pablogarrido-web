import fs from "node:fs";
import { Pool } from "pg";

const env = fs.readFileSync("apps/web/.env.local", "utf8");
const dbUrl = env.match(/DATABASE_URL=(.+)/)[1].trim();

const pool = new Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
});

const mvps = [
  {
    slug: "analitica-procesos-industriales",
    title: "Analítica de procesos industriales",
    category: "Analítica de procesos e ingeniería",
    year: "2026",
    summary:
      "Plataforma interactiva reproducible de analítica industrial basada en Python, SQLite y React. Procesa registros de turnos, filtra datos fuera de especificación y calcula indicadores operacionales con gráficos interactivos.",
    outcome:
      "Flujo reproducible de 3 semanas de turnos: detección de anomalías, cálculo de recuperación y alertas visuales.",
    problem:
      "Los tableros industriales suelen depender de datos no trazables o cálculos opacos sin control de registros inválidos ni reglas explícitas de calidad.",
    features: [
      "Procesamiento y limpieza reproducible con Python y SQLite",
      "Detección y filtrado de turnos con anomalías operacionales",
      "Cálculo de recuperación metalúrgica y leyes de concentrado",
      "Gráficos interactivos SVG con reglas de alerta visual",
    ],
    demoUrl: "/proyectos/analitica-procesos-industriales",
    repoUrl: "https://github.com/PablesStayla/pablogarrido-web",
    developmentStatus: "mvp",
    tags: ["Python", "SQLite", "React", "SVG", "Analítica industrial"],
    featured: true,
    sortOrder: 1,
  },
  {
    slug: "cartografia-minera-sig",
    title: "Cartografía minera de Chile con SIG",
    category: "Geoinformación y SIG",
    year: "2026",
    summary:
      "Mapa interactivo autoalojado de las 14 faenas principales de cobre en Chile con geodatos verificables, recortado con QGIS y publicado sin servicios de teselas ni APIs de terceros.",
    outcome:
      "Capa GeoJSON abierta de faenas de cobre y mapa interactivo autoalojado en SVG sin dependencias de terceros.",
    problem:
      "Los mapas web para minería suelen depender de servicios de terceros privativos (Mapbox, Google Maps) y ocultan la procedencia y la incertidumbre de las coordenadas.",
    features: [
      "Flujo completo y reproducible de geoinformación con QGIS y Natural Earth",
      "Capas GeoJSON optimizadas y proyectadas en SVG nativo con d3-geo",
      "Fichas informativas por faena (operador, región, coordenadas)",
      "Autoalojado: 0 llamadas de red a servidores de mapas externos",
    ],
    demoUrl: "/proyectos/cartografia-minera-sig",
    repoUrl: "https://github.com/PablesStayla/pablogarrido-web",
    developmentStatus: "mvp",
    tags: ["QGIS", "GeoJSON", "React", "SVG", "d3-geo", "Cartografía"],
    featured: true,
    sortOrder: 2,
  },
  {
    slug: "mineria-datos-abiertos",
    title: "Minería y datos abiertos (WDI)",
    category: "Datos abiertos y series de tiempo",
    year: "2026",
    summary:
      "Pipeline de extracción y visualización de indicadores macroeconómicos de minería chilena desde la API del Banco Mundial (World Development Indicators).",
    outcome:
      "Pipeline en vivo para consultar 25 años de exportaciones mineras oficiales con análisis de variaciones anuales.",
    problem:
      "Analizar series históricas oficiales requiere manejar discontinuidades en datos públicos, validar series temporales y transparentar qué mide y qué no mide un indicador macroeconómico.",
    features: [
      "Consumo en vivo y tipado de la API REST del Banco Mundial",
      "Validación de observaciones históricas (2000–2025)",
      "Cálculo de tendencias y visualización temporal SVG nativa",
      "Tratamiento honesto de vacíos de datos y límites metodológicos",
    ],
    demoUrl: "/proyectos/mineria-datos-abiertos",
    repoUrl: "https://github.com/PablesStayla/pablogarrido-web",
    developmentStatus: "mvp",
    tags: ["API REST", "Banco Mundial", "TypeScript", "React", "Series de tiempo"],
    featured: true,
    sortOrder: 3,
  },
  {
    slug: "simulacion-metalurgica-flotacion-pourbaix",
    title: "Suite de simuladores de fenómenos metalúrgicos",
    category: "Modelamiento y metalurgia aplicada",
    year: "2026",
    summary:
      "Herramientas interactivas de ingeniería: modelo de cinética de flotación de primer orden, balance de masa Sankey de dos productos y diagrama Eh-pH de Pourbaix para el sistema Cu-H₂O.",
    outcome:
      "4 simuladores interactivos en el navegador: cinética R(t), balance de dos productos, Pourbaix Cu-H2O y planta en vivo.",
    problem:
      "El software de modelación metalúrgica tradicional (HSC, METSIM) es de código cerrado, de alto costo de licencia y no permite visualización ni exploración paramétrica en el navegador.",
    features: [
      "Cinética de flotación: R(t) = R∞·(1 − e^(−kt)) con recálculo dinámico",
      "Balance de masa de dos productos con diagrama Sankey proporcional",
      "Diagrama de Pourbaix del cobre con fronteras termodinámicas de Nernst y test punto-en-polígono",
      "Simulador de instrumentación de planta en vivo con series temporales",
    ],
    demoUrl: "/proyectos/simulacion-metalurgica-flotacion-pourbaix",
    repoUrl: "https://github.com/PablesStayla/pablogarrido-web",
    developmentStatus: "mvp",
    tags: ["React", "SVG", "Cinética", "Pourbaix", "Balance de masa", "Termodinámica"],
    featured: true,
    sortOrder: 4,
  },
];

async function seed() {
  try {
    for (const m of mvps) {
      const exist = await pool.query("SELECT id FROM projects WHERE slug = $1", [m.slug]);
      if (exist.rows.length === 0) {
        await pool.query(
          `INSERT INTO projects (
            slug, title, category, year, summary, outcome, problem, features,
            demo_url, repo_url, development_status, tags, featured, status, sort_order
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            m.slug,
            m.title,
            m.category,
            m.year,
            m.summary,
            m.outcome,
            m.problem,
            JSON.stringify(m.features),
            m.demoUrl,
            m.repoUrl,
            m.developmentStatus,
            JSON.stringify(m.tags),
            m.featured,
            "published",
            m.sortOrder,
          ],
        );
        console.log("Inserted project MVP:", m.slug);
      } else {
        await pool.query(
          `UPDATE projects SET 
            title = $1, category = $2, year = $3, summary = $4, outcome = $5,
            problem = $6, features = $7, demo_url = $8, repo_url = $9,
            development_status = $10, tags = $11, featured = $12, sort_order = $13
          WHERE slug = $14`,
          [
            m.title,
            m.category,
            m.year,
            m.summary,
            m.outcome,
            m.problem,
            JSON.stringify(m.features),
            m.demoUrl,
            m.repoUrl,
            m.developmentStatus,
            JSON.stringify(m.tags),
            m.featured,
            m.sortOrder,
            m.slug,
          ],
        );
        console.log("Updated project MVP:", m.slug);
      }
    }
    const all = await pool.query(
      "SELECT id, slug, title, development_status FROM projects ORDER BY sort_order ASC, id ASC",
    );
    console.log("Current projects in DB:", all.rows);
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
