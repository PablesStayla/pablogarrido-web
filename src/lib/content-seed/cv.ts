/** Semilla del CV: experiencia, formación, certificaciones, habilidades e idiomas. */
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
