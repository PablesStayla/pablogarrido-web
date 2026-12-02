/** Semilla de proyectos del portafolio. */
export type Project = {
  slug?: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  /** Evidencia breve del resultado; vacía si no aplica. */
  outcome?: string;
  problem?: string;
  features?: string[];
  demoUrl?: string;
  repoUrl?: string;
  developmentStatus?: "completado" | "mvp" | "en_desarrollo" | "prototipo";
  tags: string[];
  featured: boolean;
};
export const projects: Project[] = [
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
  },
  {
    slug: "mojabilidad-infiltracion-minerales-oxidados",
    title: "Mojabilidad e infiltración en minerales oxidados",
    category: "CODELCO · Memoria de título",
    year: "2022–2023",
    summary:
      "Diseño experimental y caracterización de minerales DGM y DRT, integrados con 8 simulaciones CFD 2D para estudiar interacción mineral–solución, capilaridad y aire atrapado.",
    outcome:
      "8 simulaciones CFD 2D sobre un protocolo experimental reproducible para separar capilaridad y aire atrapado.",
    problem:
      "La falta de comprensión de la mojabilidad y el aire atrapado en minerales oxidados dificulta predecir la eficiencia de lixiviación en pilas.",
    features: [
      "Protocolo experimental con gota sésil y goniometría",
      "Caracterización mineralógica por FRX, DRX y BET",
      "Modelamiento bifásico 2D en OpenFOAM de capilaridad",
    ],
    demoUrl: "",
    repoUrl: "",
    developmentStatus: "completado",
    tags: ["OpenFOAM", "Hidrometalurgia", "FRX / DRX / BET"],
    featured: true,
  },
  {
    slug: "minihidrociclones-en-serie",
    title: "Minihidrociclones en serie: geometría y separación",
    category: "UdeC · Proyecto FONDECYT",
    year: "2024–2025",
    summary:
      "12 simulaciones en ANSYS Fluent variando vortex finder y apex. Comparación de geometrías, parámetros y convergencia para apoyar el estudio hidráulico y de separación.",
    outcome:
      "12 geometrías comparadas bajo un mismo criterio de convergencia para dimensionar vortex finder y apex.",
    problem:
      "Optimizar la separación de partículas ultrafinas requiere comparar sistemáticamente la influencia geométrica del vortex finder y apex sin incurrir en costos de prototipado físico.",
    features: [
      "12 geometrías modeladas bajo criterios idénticos de convergencia",
      "Evaluación de corte de separación d50 y recirculación",
      "Análisis paramétrico de velocidad axial y tangencial",
    ],
    demoUrl: "",
    repoUrl: "",
    developmentStatus: "completado",
    tags: ["ANSYS Fluent", "CFD", "Análisis paramétrico"],
    featured: true,
  },
  {
    slug: "software-integracion-herramientas-ia",
    title: "Software e integración de herramientas con IA",
    category: "Desarrollo independiente",
    year: "2026",
    summary:
      "Aplicaciones y prototipos con TypeScript y Python; servidores MCP para conectar servicios y recursos externos con asistentes de IA, con foco en modularidad y documentación.",
    outcome: "Servidores MCP modulares y documentados, listos para conectar servicios externos.",
    problem:
      "Conectar modelos de lenguaje con herramientas de ingeniería y bases de datos locales requiere protocolos abiertos, tipado estricto y ejecución modular.",
    features: [
      "Servidores Model Context Protocol (MCP) en TypeScript y Python",
      "Integración con asistentes inteligentes y APIs de ingeniería",
      "Documentación reproducible y contratos de datos seguros",
    ],
    demoUrl: "",
    repoUrl: "https://github.com/PablesStayla/pablogarrido-web",
    developmentStatus: "mvp",
    tags: ["TypeScript", "Python", "MCP"],
    featured: true,
  },
  {
    slug: "remocion-caolinita-ultrafina-cfd",
    title: "Modelación CFD para remoción de caolinita ultrafina",
    category: "Investigación CFD · En curso",
    year: "En curso",
    summary:
      "Modelación CFD de un sistema O–F de dos minihidrociclones con segunda etapa asimétrica para la remoción de caolinita ultrafina.",
    outcome: "Línea de investigación numérica en curso en procesamiento de minerales (UdeC).",
    problem:
      "La presencia de arcillas ultrafinas (caolinita) deteriora la reología de pulpas y la flotación de cobre, requiriendo circuitos de clasificación avanzados.",
    features: [
      "Modelación numérica CFD en procesamiento de minerales (UdeC)",
      "Diseño de circuito de segunda etapa con separación asimétrica",
      "Simulación multifásica y validación de cortes finos (sub-10 µm)",
    ],
    demoUrl: "",
    repoUrl: "",
    developmentStatus: "en_desarrollo",
    tags: ["Modelamiento", "Minihidrociclones", "Investigación"],
    featured: false,
  },
];
