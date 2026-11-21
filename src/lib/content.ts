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
  { value: "46", label: "Estudiantes en software de ingeniería" },
  { value: "220+", label: "Horas de formación certificada" },
];
/** Semilla anterior: permite respetar textos personalizados sin pisar contenido de producción. */
export const previousAboutSeed = {
  heading: "Entre el experimento, el modelo y la decisión",
  paragraphs: [
    "Soy Ingeniero Civil Metalúrgico de la Universidad de Concepción, titulado con Distinción Máxima y estudiante de Magíster en Ingeniería Metalúrgica, con foco en procesamiento de minerales.",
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
      "Python/pandas, R, SQL, Excel/VBA, Power BI y Tableau para reportabilidad reproducible.",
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
      "Desarrollo con TypeScript y Python, integración de servicios y servidores MCP. Fundamentos de evaluación de modelos.",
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
    role: "Desarrollador Full Stack independiente",
    company: "Servicios profesionales · Remoto",
    highlights: [
      "Aplicaciones web con TypeScript y Python e integración con servicios externos.",
      "Servidores MCP para conectar herramientas, datos y asistentes de IA.",
      "Prototipado, componentes reutilizables y documentación técnica.",
    ],
  },
  {
    period: "Octubre 2024 — Febrero 2025",
    role: "Investigador colaborador y analista de modelamiento CFD",
    company: "Universidad de Concepción · FONDECYT N.º 11220582 · Colaboración SMI–ICE–Chile",
    highlights: [
      "12 simulaciones CFD en ANSYS Fluent de minihidrociclones conectados en serie.",
      "Evaluación de vortex finder y apex, mallado, condiciones de borde y convergencia.",
      "Organización de parámetros y resultados para comparación y discusión técnica.",
    ],
  },
  {
    period: "Mayo 2022 — Enero 2023",
    role: "Memorista · Hidrometalurgia, lixiviación y CFD",
    company: "CODELCO · División Chuquicamata · Dirección de Procesos Metalúrgicos",
    highlights: [
      "Estudio experimental de mojabilidad e infiltración en minerales oxidados del Distrito Norte.",
      "Caracterización con FRX, DRX, BET, gota sésil, goniometría y procesamiento de imágenes.",
      "8 simulaciones CFD 2D en OpenFOAM 10 sobre capilaridad y aire atrapado en medios porosos.",
    ],
  },
  {
    period: "Septiembre 2020 — Diciembre 2021",
    role: "Ayudante de docencia universitaria",
    company: "Departamento de Ingeniería Metalúrgica · Universidad de Concepción",
    highlights: [
      "Software de ingeniería para 46 estudiantes: MATLAB/Octave, HSC Chemistry y Excel/VBA.",
      "Apoyo académico en cinco asignaturas: software, concentración, cinética, flotación e hidrometalurgia.",
      "Guía de experiencias, evaluación de informes y comunicación de resultados experimentales.",
    ],
  },
];
export const education = [
  {
    period: "En curso",
    degree: "Magíster en Ingeniería Metalúrgica",
    school: "Universidad de Concepción",
    note: "Procesamiento de minerales. Tesis: CFD de dos minihidrociclones con segunda etapa asimétrica para remoción de caolinita ultrafina.",
  },
  {
    period: "Febrero 2024",
    degree: "Ingeniería Civil Metalúrgica",
    school: "Universidad de Concepción",
    note: "Distinción Máxima. Beca de Articulación Pregrado–Postgrado (2023).",
  },
  {
    period: "Agosto 2021",
    degree: "Licenciatura en Ciencias de la Ingeniería",
    school: "Universidad de Concepción",
    note: "",
  },
  {
    period: "Junio 2014",
    degree: "Técnico de Nivel Medio en Mecánica Industrial",
    school: "Liceo Industrial de Concepción",
    note: "Práctica técnica en INDAMA LTDA: mantenimiento, fabricación e interpretación de planos.",
  },
];
export const certifications = [
  "Lean Six Sigma White Belt · CSSC · 2026 (introductorio)",
  "Certificado Profesional en Análisis de Datos · Google/Coursera · 2024 · 178 horas",
  "Hidrógeno Verde: Oportunidades & Aplicaciones · CORFO · 2024 · 30 horas",
  "Básico de Software METSIM · One Brain · 2021 · 16 horas",
  "Project Management Foundations · LinkedIn Learning · 2021",
  "Introducción al Procesado de Minerales de Cobre · Nube Minera · 2021",
  "Crash Course on Python · Google/Coursera · 2021",
  "Power BI Desktop · Udemy · 2021",
  "Excel avanzado y MATLAB · Udemy · 2021",
];
export const skills = {
  software: [
    "ANSYS Fluent",
    "OpenFOAM",
    "METSIM (formación básica)",
    "HSC Chemistry",
    "Python / pandas",
    "SQL",
    "R / RStudio",
    "Power BI",
    "Tableau",
    "MATLAB / Simulink",
    "Excel avanzado / VBA",
    "TypeScript",
    "MS Project",
    "AutoCAD / Inventor",
  ],
  areas: [
    "Hidrometalurgia y lixiviación",
    "Simulación CFD y medios porosos",
    "Procesamiento y separación de minerales",
    "Caracterización FRX / DRX / BET",
    "Balances de masa y análisis paramétrico",
    "Analítica, automatización y reportabilidad",
    "IA/ML: fundamentos y calidad de datos",
    "Próximo aprendizaje: JKSimMet",
  ],
};
export const languages = [
  { name: "Español", level: "Nativo" },
  { name: "Inglés", level: "B2 estimado · lectura técnica alta" },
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
    title: "Mojabilidad e infiltración en minerales oxidados",
    category: "CODELCO · Memoria de título",
    year: "2022–2023",
    summary:
      "Diseño experimental y caracterización de minerales DGM y DRT, integrados con 8 simulaciones CFD 2D para estudiar interacción mineral–solución, capilaridad y aire atrapado.",
    outcome:
      "8 simulaciones CFD 2D sobre un protocolo experimental reproducible para separar capilaridad y aire atrapado.",
    tags: ["OpenFOAM", "Hidrometalurgia", "FRX / DRX / BET"],
    featured: true,
  },
  {
    title: "Minihidrociclones en serie: geometría y separación",
    category: "UdeC · Proyecto FONDECYT",
    year: "2024–2025",
    summary:
      "12 simulaciones en ANSYS Fluent variando vortex finder y apex. Comparación de geometrías, parámetros y convergencia para apoyar el estudio hidráulico y de separación.",
    outcome:
      "12 geometrías comparadas bajo un mismo criterio de convergencia para dimensionar vortex finder y apex.",
    tags: ["ANSYS Fluent", "CFD", "Análisis paramétrico"],
    featured: true,
  },
  {
    title: "Software e integración de herramientas con IA",
    category: "Desarrollo independiente",
    year: "2026",
    summary:
      "Aplicaciones y prototipos con TypeScript y Python; servidores MCP para conectar servicios y recursos externos con asistentes de IA, con foco en modularidad y documentación.",
    outcome: "Servidores MCP modulares y documentados, listos para conectar servicios externos.",
    tags: ["TypeScript", "Python", "MCP"],
    featured: true,
  },
  {
    title: "Modelación CFD para remoción de caolinita ultrafina",
    category: "Tesis de magíster · En curso",
    year: "En curso",
    summary:
      "Modelación de un sistema O–F de dos minihidrociclones con segunda etapa asimétrica, como línea de investigación del Magíster en Ingeniería Metalúrgica.",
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
