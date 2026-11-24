/** Fuente editorial: CV maestro de Pablo Garrido. Sin métricas inventadas. */
export const site = {
  name: "Pablo Garrido",
  title: "Ingeniero Civil Metalúrgico",
  tagline:
    "Procesos, simulación CFD y analítica de datos aplicada a minería y metalurgia. Transformo evidencia experimental y modelos numéricos en decisiones técnicas trazables.",
  location: "Concepción, Chile",
  email: "PabloEGarridoM@gmail.com",
  linkedin: "",
  github: "https://github.com/PablesStayla",
  availability: "Abierto a oportunidades · Movilidad nacional",
};
export const stats = [
  { value: "20", label: "Simulaciones CFD documentadas" },
  { value: "5", label: "Asignaturas de docencia universitaria UdeC" },
  { value: "220+", label: "Horas de formación certificada" },
];
/** Semilla anterior: permite respetar textos personalizados sin pisar contenido de producción. */
export const previousAboutSeed = {
  heading: "Entre el experimento, el modelo y la decisión",
  paragraphs: [
    "Soy Ingeniero Civil Metalúrgico de la Universidad de Concepción, titulado con Distinción Máxima, con foco en procesamiento de minerales.",
    "Mi experiencia conecta la investigación experimental en CODELCO Chuquicamata con la simulación CFD en OpenFOAM y ANSYS Fluent. Me interesa comprender los fenómenos físicos para aportar a procesos y proyectos metalúrgicos.",
    "Integro Python, SQL, visualización y desarrollo de software para organizar evidencia, automatizar análisis y comunicar resultados reproducibles. Busco oportunidades en procesos, proyectos, modelamiento e innovación.",
  ],
};

export const about = {
  label: "Quién soy",
  heading: "La ingeniería empieza con una buena pregunta",
  paragraphs: [
    "Mi curiosidad por entender cómo funcionan las cosas se convirtió en una forma de aprender y trabajar. Todo tomó un nuevo rumbo cuando descubrí MATLAB en la universidad.",
    "Lo que comenzó ayudando a mis compañeros me llevó a mi primera ayudantía. Después vinieron la investigación experimental en CODELCO, la simulación CFD y el desarrollo de herramientas digitales para analizar problemas complejos.",
    "Hoy conecto ingeniería metalúrgica, programación, datos e inteligencia artificial para automatizar tareas repetitivas y dedicar más tiempo a lo esencial: comprender procesos, evaluar alternativas y tomar mejores decisiones técnicas. La pregunta sigue siendo la misma: ¿cómo podemos hacerlo mejor?",
  ],
};
export const specialities = [
  {
    title: "Procesos e hidrometalurgia",
    description:
      "Lixiviación, aglomeración, humectación y caracterización experimental de minerales oxidados de cobre.",
  },
  {
    title: "Simulación CFD",
    description:
      "OpenFOAM y ANSYS Fluent: geometría, mallado, condiciones de borde, convergencia y análisis paramétrico.",
  },
  {
    title: "Datos y automatización",
    description:
      "Python/pandas, R, SQL, QGIS, Excel/VBA, Power BI y Tableau para reportabilidad reproducible.",
  },
  {
    title: "Simulación de procesos",
    description:
      "Formación básica en METSIM y herramientas HSC Chemistry. JKSimMet como próximo objetivo de aprendizaje.",
  },
  {
    title: "Proyectos e investigación",
    description:
      "Planificación experimental, documentación técnica y comunicación con equipos industriales y académicos.",
  },
  {
    title: "Software e IA aplicada",
    description:
      "Desarrollo con TypeScript y Python, flujos RAG, integración de servicios y servidores MCP.",
  },
];
export type Experience = {
  period: string;
  role: string;
  company: string;
  highlights: string[];
  responsibilities?: string[];
  achievements?: string[];
  skillsUsed?: string[];
};
export const experience: Experience[] = [
  {
    period: "Enero 2026 — Actualidad",
    role: "Ingeniero de Datos, Automatización e IA (Consultor Freelance)",
    company: "Servicios profesionales y consultoría independiente · Remoto",
    highlights: [
      "Implementé flujos de IA (APIs, arquitecturas RAG y servidores MCP) para estructurar y consultar repositorios técnicos con trazabilidad.",
      "Construí pipelines ETL y controles QA/QC en Python (pandas, scikit-learn), SQL y QGIS conectados a tableros KPI en Power BI y Excel/VBA.",
      "Desplegué plataforma web técnica en TypeScript (Next.js y PostgreSQL) con panel administrativo, analítica y cartografía minera interactiva.",
    ],
    responsibilities: [
      "Diseñé e implementé integraciones de modelos de IA vía APIs, arquitecturas RAG y agentes autónomos para estructurar y consultar datos técnicos.",
      "Construí pipelines ETL y validación QA/QC con Python (pandas, scikit-learn), SQL y QGIS integrados a dashboards ejecutivos en Power BI y reportes Excel/VBA.",
      "Desarrollé aplicaciones web en TypeScript (Next.js, React, PostgreSQL) y servidores Model Context Protocol (MCP) con contratos tipados y trazabilidad.",
    ],
    achievements: [
      "Automaticé procesos de limpieza, cruce de bases de datos y reportabilidad en Python/SQL, eliminando reprocesos manuales en la generación de informes.",
      "Desplegué en producción una plataforma web full-stack (web pública + panel administrativo) con simuladores metalúrgicos, analítica y cartografía geoespacial.",
    ],
    skillsUsed: [
      "Python (pandas, scikit-learn)",
      "SQL / PostgreSQL",
      "TypeScript / Next.js",
      "RAG / MCP",
      "Power BI",
      "QGIS",
      "Excel / VBA",
    ],
  },
  {
    period: "Octubre 2024 — Febrero 2025",
    role: "Ingeniero de Procesos y Simulación CFD (Proyecto I+D)",
    company: "Universidad de Concepción · FONDECYT N.º 11220582 · Colaboración SMI–ICE–Chile",
    highlights: [
      "Ejecuté un diseño experimental factorial de 12 configuraciones en ANSYS Fluent para optimizar clarificación de agua recirculada y remoción de arcillas finas.",
      "Estandaricé la verificación numérica ASME V&V y GCI en mallas de hasta 864.000 celdas, logrando cierres de balance másico con error < 0.1 %.",
      "Validé la capacidad predictiva del modelo CFD frente a bancada hidráulica instrumentada (P&ID, prototipos 3D ±0.05 mm) con error ≤ 15 %.",
    ],
    responsibilities: [
      "Ejecuté un diseño experimental factorial de 12 configuraciones en ANSYS Fluent evaluando compromisos entre remoción de arcillas finas, recuperación hídrica y energía.",
      "Automaticé corridas paramétricas en clúster HPC y el postprocesamiento estadístico transitorio mediante scripts reproducibles en Python/pandas.",
      "Especifiqué la validación en bancada hidráulica de circuito cerrado: diagrama P&ID, prototipos 3D (±0.05 mm) y control de presión, caudal, turbidez y granulometría.",
    ],
    achievements: [
      "Estandaricé protocolos de verificación numérica ASME V&V y GCI en mallas de hasta 864.000 celdas, cerrando balances másicos con error < 0.1 %.",
      "Validé las predicciones del modelo CFD contra ensayos experimentales en bancada hidráulica dentro de un margen de error ≤ 15 %.",
    ],
    skillsUsed: [
      "ANSYS Fluent",
      "Python / pandas",
      "ASME V&V / GCI",
      "HPC",
      "P&ID",
      "Diseño Experimental (DOE)",
    ],
  },
  {
    period: "Mayo 2022 — Enero 2023",
    role: "Ingeniero Memorista — Hidrometalurgia, Lixiviación y CFD",
    company: "CODELCO · División Chuquicamata · Dirección de Procesos Metalúrgicos",
    highlights: [
      "Diagnostiqué cuellos de botella en lixiviación en pilas de minerales oxidados (Gabriela Mistral y Radomiro Tomic) correlacionando FRX, DRX y BET en 14 % H₂SO₄.",
      "Cuantifiqué +16 % de infiltración capilar en riego no saturado frente a −67 % de penetración ácida por inundación (24.3 a 8.0 mm) tras 576 h y > 400 imágenes en ImageJ.",
      "Modelé 8 escenarios multifásicos en OpenFOAM 10 y Blender (376.000 celdas, 48 núcleos) y validé un protocolo óptico de mojabilidad con precisión > 99 %.",
    ],
    responsibilities: [
      "Diagnostiqué mecanismos de infiltración en lixiviación en pilas de minerales oxidados (Gabriela Mistral y Radomiro Tomic), correlacionando FRX, DRX y BET con cinética en 14 % H₂SO₄.",
      "Procesé series experimentales de hasta 576 horas y > 400 imágenes microscópicas en ImageJ para cuantificar mojabilidad y frentes de avance.",
      "Modelé 8 escenarios multifásicos líquido–aire en OpenFOAM 10 y Blender sobre mallas de 376.000 celdas ejecutadas en servidor HPC de 48 núcleos.",
    ],
    achievements: [
      "Demostré experimentalmente que el riego no saturado incrementa hasta 16 % la infiltración capilar, mientras la inundación reduce hasta 67 % la penetración ácida (24.3 a 8.0 mm).",
      "Desarrollé y validé un protocolo óptico de bajo costo para ángulo de contacto con precisión > 99 % (error < 1 % en patrón PTFE) y criterio operacional < 45°; memoria aprobada con Distinción Máxima.",
    ],
    skillsUsed: [
      "OpenFOAM 10",
      "Blender",
      "ImageJ",
      "FRX / DRX / BET",
      "Hidrometalurgia",
      "Lixiviación en pilas",
    ],
  },
];
export const education = [
  {
    period: "Febrero 2024",
    degree: "Ingeniería Civil Metalúrgica",
    school: "Universidad de Concepción",
    note: "Titulación con Distinción Máxima. Memoria experimental y CFD en hidrometalurgia (OpenFOAM, FRX/DRX/BET); foco en procesamiento de minerales, balances metalúrgicos y simulación de procesos.",
  },
  {
    period: "Agosto 2021",
    degree: "Licenciatura en Ciencias de la Ingeniería",
    school: "Universidad de Concepción",
    note: "Formación cuantitativa en termodinámica, fenómenos de transporte, cinética química, estadística aplicada y métodos numéricos (MATLAB/Octave, Python).",
  },
  {
    period: "Junio 2014",
    degree: "Técnico de Nivel Medio en Mecánica Industrial",
    school: "Liceo Industrial de Concepción",
    note: "Especialidad en mantenimiento mecánico preventivo/correctivo, mecanizado de piezas, metrología e interpretación de planos técnicos bajo normas de seguridad industrial (práctica en INDAMA LTDA).",
  },
];
export const certifications = [
  "Lean Six Sigma White Belt · CSSC · 2026",
  "Certificado Profesional en Análisis de Datos · Google–Coursera · 2024 · 178 horas",
  "Hidrógeno Verde: Oportunidades & Aplicaciones · CORFO · 2024 · 30 horas",
  "Herramientas Técnicas para la Administración de RR.HH. · UdeC Capacita · 2022 · 40 horas",
  "Básico de Software METSIM · One Brain · 2021 · 16 horas",
  "Crash Course on Python · Google–Coursera · 2021 · 31 horas",
  "Project Management Foundations · LinkedIn Learning · 2021",
  "Introducción al Procesado de Minerales de Cobre · Nube Minera · 2021 · 13 horas",
  "Communication Foundations · LinkedIn Learning · 2021",
  "Power BI Desktop, Excel Avanzado y MATLAB Desde Cero · Udemy · 2021 · 39.5 horas",
];
export const skills = {
  software: [
    "Python / pandas / scikit-learn",
    "SQL",
    "TypeScript",
    "R / RStudio",
    "Power BI",
    "Tableau",
    "QGIS",
    "ANSYS Fluent",
    "OpenFOAM",
    "HSC Chemistry",
    "METSIM",
    "Minitab",
    "MATLAB / Octave",
    "Excel avanzado / VBA",
    "ImageJ",
    "APIs / RAG / MCP",
    "MS Project",
    "AutoCAD / Inventor",
  ],
  areas: [
    "Hidrometalurgia y lixiviación",
    "Simulación CFD y validación ASME V&V",
    "Procesamiento y separación de minerales",
    "Caracterización FRX / DRX / BET",
    "Big Data, ETL y automatización",
    "BI y análisis geoespacial (QGIS)",
    "IA aplicada, flujos RAG y servidores MCP",
    "Lean Six Sigma, DOE y calidad QA",
  ],
};
export const languages = [
  { name: "Español", level: "Nativo" },
  { name: "Inglés", level: "Intermedio-avanzado (B2) · lectura técnica alta" },
];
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
/** Curso de ejemplo de la semilla: ficha de venta, lecciones y plantilla. */
export const seedCourses = [
  {
    slug: "fundamentos-de-flotacion",
    title: "Fundamentos de flotación",
    summary:
      "Curso introductorio a la flotación por espumas: química de superficies, reactivos y variables de operación para leer resultados de laboratorio y de planta.",
    landingMd: `# Fundamentos de flotación

La flotación por espumas es el proceso de concentración más utilizado en la minería del cobre. Entender por qué una partícula se adhiere a una burbuja —y otra no— es la base para operar, optimizar y diagnosticar una planta concentradora.

En este curso revisarás la **química de superficies** que gobierna el proceso, el rol de los **reactivos** (colectores, espumantes y modificadores) y las **variables de operación** que se controlan a diario: granulometría, pH, aireación y tiempo de flotación.

El enfoque es aplicado: cada concepto se conecta con pruebas de flotación batch y con la operación industrial, para interpretar resultados y tomar decisiones con criterio metalúrgico.`,
    priceClp: 49990,
    status: "published",
  },
  {
    slug: "curso-borrador",
    title: "Curso en borrador",
    summary:
      "Curso aún no publicado: borrador de la ficha de venta que no debe aparecer en el catálogo público.",
    landingMd: `# Curso en borrador

Esta ficha es un borrador interno y aún no se ha publicado. No aparece en el catálogo público ni está disponible para compra.`,
    priceClp: 39990,
    status: "draft",
  },
];
export const seedLessons = [
  {
    slug: "introduccion-a-la-flotacion",
    title: "Introducción a la flotación",
    contentMd: `# Introducción a la flotación

La flotación es un proceso de separación que aprovecha diferencias en la **mojabilidad superficial** de las partículas: las hidrofóbicas se adhieren a burbujas de aire y ascienden con la espuma, mientras que las hidrofílicas permanecen en la pulpa.

## Componentes del sistema

- **Fase sólida**: mineral molido, con las especies de interés y la ganga.
- **Fase líquida**: agua con los reactivos disueltos.
- **Fase gaseosa**: burbujas de aire dispersas en la pulpa.

Al cerrar la lección podrás describir el circuito básico de flotación y reconocer el rol de cada fase en la separación.`,
  },
  {
    slug: "cinetica-de-flotacion",
    title: "Cinética de flotación",
    contentMd: `# Cinética de flotación

La velocidad con que una especie se recupera en la espuma se describe con modelos cinéticos de primer orden:

$$R = R_{\\infty} \\left(1 - e^{-kt}\\right)$$

donde $R$ es la recuperación acumulada, $R_{\\infty}$ la recuperación máxima alcanzable, $k$ la constante cinética y $t$ el tiempo de flotación.

## Lectura metalúrgica

- Una **constante $k$ alta** indica partículas liberadas, hidrofóbicas y de tamaño adecuado.
- Una **$k$ baja** puede reflejar problemas de liberación, granulometría, reactivos o arrastre de ganga.

Las pruebas de flotación batch entregan curvas de recuperación en función del tiempo, desde las que se estiman $k$ y $R_{\\infty}$ para comparar condiciones de operación de forma sistemática.`,
  },
];
export const seedTemplates = [
  {
    slug: "balance-de-masa",
    title: "Balance de masa — plantilla",
    descriptionMd:
      "Planilla Excel para construir balances de masa en circuitos de concentración: hojas de cálculo con fórmulas, diagrama de flujo y verificación de cierre por componente. Incluye instrucciones de uso y un ejemplo resuelto paso a paso.",
    priceClp: 9990,
    fileName: "balance-masa.xlsx",
    status: "published",
  },
];
export const contact = {
  label: "Contacto",
  heading: "Conversemos de tu próximo proyecto",
  text: "Abierto a oportunidades en procesos, proyectos, simulación y analítica aplicada. Movilidad nacional y disposición a trabajo en terreno.",
  cta: "Escribir un correo",
  secondary: "También en",
};
export const techStack = [
  "OpenFOAM",
  "ANSYS Fluent",
  "METSIM",
  "Python",
  "SQL",
  "Power BI",
  "TypeScript",
];
export const sampleMessages: { name: string; email: string; body: string; read: boolean }[] = [];
