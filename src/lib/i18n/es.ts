import type { ProjectArtVariant } from "@/lib/project-art";

/** Titular editorial: líneas con salto duro + línea final en cursiva (clase `em`). */
export type Headline = {
  lines: string[];
  accent: string;
};

export type StoryChapter = {
  id: string;
  label: string;
  title: string;
  text: string;
  tools: string;
  metric: string;
  unit: string;
  caption: string;
  symbol: string;
  detail: string;
};

export type FeaturedProject = {
  id: string;
  href: string;
  meta: string;
  title: string;
  summary: string;
  /** Evidencia breve del resultado; se omite si está vacía. */
  outcome?: string;
  tags: string[];
};

export type AboutSection = {
  eyebrow: string;
  /** Ancla de la sección (`#sobre-mi` en ES, `#about` en EN). */
  anchor: string;
  /** Si está definido, se pinta el enlace de cierre de la sección. */
  cta?: string;
  /** Texto plano (ajustes de la BD) o titular artístico. */
  heading: string | Headline;
  /** Párrafos; el primero se muestra como lead. */
  paragraphs: string[];
};

export type Dictionary = {
  nav: {
    home: string;
    courses: string;
    projects: string;
    laboratory: string;
    cv: string;
    contact: string;
    search: string;
  };
  hero: {
    availability: string;
    role: string;
    manifesto: Headline;
    description: string;
    contactCta: string;
    downloadCta: string;
    /** Prueba rápida para reclutadores: solo hechos presentes en el sitio. */
    credentials: string[];
    /** Nombre accesible de la lista de credenciales. */
    credentialsLabel: string;
    location: string;
    portraitAlt: string;
  };
  specialties: {
    eyebrow: string;
    heading: Headline;
    intro: string;
    items: Array<{ title: string; description: string }>;
  };
  about: AboutSection;
  projects: {
    eyebrow: string;
    /** Ancla de la sección (`#proyectos` en ES, `#projects` en EN). */
    anchor: string;
    heading: Headline;
    ctaAll: string;
    /** Enlace visible de cada tarjeta de proyecto. */
    open: string;
    footnote: string;
    empty: string;
    /** Pie de cada ilustración de proyecto, por variante (ver src/lib/project-art.ts). */
    artLabels: Record<ProjectArtVariant, string>;
    /** Solo EN: destacados estáticos (en ES vienen de la BD). */
    items?: FeaturedProject[];
  };
  career: {
    /** Banda mínima de trayectoria al pie de la portada. */
    eyebrow: string;
    cta: string;
  };
  lab: {
    eyebrow: string;
    /** Lleva el punto carmesí final (`<span className="brand-dot">.`). */
    heading: string;
    intro: string;
    mode: "links" | "cta";
    links?: { n: string; title: string; detail: string; href: string; formula: string }[];
    ctaLabel?: string;
    ctaHref?: string;
    footnote: string;
  };
  contact: {
    eyebrow: string;
    /** Ancla de la sección (`#contacto` en ambos idiomas). */
    id: string;
    heading: Headline;
    intro: string;
    cvLabel: string;
    panelHeading: string;
    /** Solo EN (panel con mailto en lugar de formulario). */
    panelIntro?: string;
    useForm: boolean;
    ctaLabel?: string;
    ctaSubject?: string;
  };
};

/**
 * Diccionario español — fuente de verdad del tipo. Literales trasladados
 * tal cual desde los componentes.
 */
export const es: Dictionary = {
  nav: {
    home: "Inicio",
    courses: "Cursos",
    projects: "Proyectos",
    laboratory: "Laboratorio",
    cv: "CV",
    contact: "Contacto",
    search: "Buscar en el sitio (Ctrl+K)",
  },
  hero: {
    availability: "Abierto a oportunidades",
    role: "Ingeniero Civil Metalúrgico · Universidad de Concepción",
    manifesto: { lines: ["Comprender el proceso."], accent: "Transformar la decisión." },
    description:
      "Conecto metalurgia, simulación y datos para abordar desafíos de ingeniería. De la evidencia experimental al modelo; del modelo a una decisión trazable.",
    contactCta: "Hablemos",
    downloadCta: "Descargar CV",
    credentials: [
      "Codelco · Memoria de título",
      "UdeC · Proyecto Fondecyt",
      "ANSYS Fluent · OpenFOAM",
      "METSIM · HSC Chemistry",
      "Python · TypeScript",
    ],
    credentialsLabel: "Credenciales destacadas",
    location: "Concepción, Chile — Movilidad nacional",
    portraitAlt: "Pablo Garrido, Ingeniero Civil Metalúrgico",
  },
  specialties: {
    eyebrow: "01 / Especialidades técnicas",
    heading: { lines: ["Áreas de dominio e", "ingeniería"], accent: "aplicada." },
    intro:
      "Integración de fundamentos metalúrgicos, modelamiento computacional y desarrollo de software técnico de alto nivel.",
    items: [
      {
        title: "Hidrometalurgia y procesos",
        description:
          "Lixiviación, aglomeración, humectación y caracterización experimental de minerales oxidados de cobre.",
      },
      {
        title: "Simulación CFD",
        description:
          "OpenFOAM y ANSYS Fluent: geometría, mallado poliédrico, condiciones de borde y convergencia.",
      },
      {
        title: "Software e IA aplicada",
        description:
          "Desarrollo con TypeScript y Python, integración de servicios y servidores MCP para modelos de lenguaje.",
      },
      {
        title: "Datos y automatización",
        description:
          "Python/pandas, R, SQL, Excel/VBA, Power BI y Tableau para reportabilidad reproducible.",
      },
      {
        title: "Simulación de procesos",
        description:
          "Formación en METSIM y herramientas termodinámicas HSC Chemistry para balance de materia y energía.",
      },
      {
        title: "Proyectos e investigación",
        description:
          "Planificación experimental, documentación técnica y comunicación entre equipos industriales y académicos.",
      },
    ],
  },
  about: {
    eyebrow: "03 / Mi historia",
    anchor: "sobre-mi",
    cta: "Leer mi historia",
    heading: { lines: ["La ingeniería empieza", "con una buena"], accent: "pregunta." },
    paragraphs: [
      "Mi curiosidad por entender cómo funcionan las cosas se convirtió en una forma de aprender y trabajar. Todo tomó un nuevo rumbo cuando descubrí MATLAB en la universidad.",
      "Lo que comenzó ayudando a mis compañeros me llevó a mi primera ayudantía. Después vinieron la investigación experimental en CODELCO, la simulación CFD y el desarrollo de herramientas digitales para analizar problemas complejos.",
      "Hoy conecto ingeniería metalúrgica, programación, datos e inteligencia artificial para automatizar tareas repetitivas y dedicar más tiempo a lo esencial: comprender procesos, evaluar alternativas y tomar mejores decisiones técnicas. La pregunta sigue siendo la misma: ¿cómo podemos hacerlo mejor?",
    ],
  },
  projects: {
    eyebrow: "02 / Trabajo seleccionado",
    anchor: "proyectos",
    heading: { lines: ["De la pregunta"], accent: "al proyecto." },
    ctaAll: "Ver todos los proyectos",
    open: "Ver proyecto",
    empty: "Pronto publicaré aquí los proyectos destacados.",
    footnote:
      "Las ilustraciones son conceptuales. Los alcances y cifras corresponden al CV; no representan resultados confidenciales ni simulaciones en ejecución.",
    artLabels: {
      grains: "MINERAL × SOLUCIÓN",
      cyclone: "GEOMETRÍA × FLUJO",
      control: "TURNOS × CONTROL",
      bars: "SERIES × TENDENCIA",
      nodes: "HERRAMIENTAS × IA",
      map: "TERRITORIO × DATOS",
      kinetics: "CINÉTICA × EQUILIBRIO",
    },
  },
  career: {
    eyebrow: "Trayectoria",
    cta: "Ver CV completo",
  },
  lab: {
    eyebrow: "05 / Ingeniería que puedes explorar",
    heading: "Laboratorio digital",
    intro:
      "Una forma de compartir conocimiento: modelos didácticos interactivos para explorar fundamentos metalúrgicos.",
    mode: "links",
    links: [
      {
        n: "01",
        title: "Cinética de flotación",
        detail: "Tiempo, velocidad y recuperación",
        href: "flotacion",
        formula: "R(t)",
      },
      {
        n: "02",
        title: "Balance de masa",
        detail: "Conservación en dos productos",
        href: "balance",
        formula: "F = C + T",
      },
      {
        n: "03",
        title: "Diagrama Eh-pH del cobre",
        detail: "Explora regiones de estabilidad",
        href: "pourbaix",
        formula: "Eh / pH",
      },
    ],
    footnote:
      "Modelos simplificados para exploración y aprendizaje; requieren validación específica antes de cualquier uso operacional.",
  },
  contact: {
    eyebrow: "04 / Lo que viene",
    id: "contacto",
    heading: { lines: ["¿Un desafío", "para abordar"], accent: "juntos?" },
    intro:
      "Abierto a oportunidades en procesos, proyectos, CFD y analítica aplicada. Disponible para movilidad nacional, terreno y colaboración interdisciplinaria.",
    cvLabel: "Ver CV",
    panelHeading: "Hablemos de la oportunidad",
    useForm: true,
  },
};
