import type { Dictionary } from "@/lib/i18n/es";

/** Diccionario inglés — contenido actual de `/en` y `englishChapters`, sin cambios. */
export const en: Dictionary = {
  nav: {
    home: "Home",
    courses: "Courses",
    projects: "Projects",
    laboratory: "Laboratory",
    cv: "CV",
    contact: "Contact",
    search: "Search the site (Ctrl+K)",
  },
  hero: {
    availability: "Open to opportunities",
    role: "Metallurgical Engineer · Universidad de Concepción",
    manifesto: { lines: ["Understand the process."], accent: "Inform the decision." },
    description:
      "I connect metallurgy, simulation and data to tackle engineering challenges. From experimental evidence to numerical models, and from models to traceable technical decisions.",
    contactCta: "Let's talk",
    downloadCta: "Download CV (Spanish)",
    credentials: [
      "Codelco · Undergraduate thesis",
      "UdeC · Fondecyt project",
      "ANSYS Fluent · OpenFOAM",
      "METSIM · HSC Chemistry",
      "Python · TypeScript",
    ],
    credentialsLabel: "Key credentials",
    location: "Concepción, Chile — Available for relocation within Chile",
    portraitAlt: "Pablo Garrido, Metallurgical Engineer",
  },
  specialties: {
    eyebrow: "01 / Technical Specialties",
    heading: { lines: ["Core domains and", "applied"], accent: "engineering." },
    intro:
      "Bridging metallurgical fundamentals, computational fluid dynamics and high-standard software engineering.",
    items: [
      {
        title: "Hydrometallurgy & Processes",
        description:
          "Leaching, agglomeration, wetting and experimental characterization of oxidized copper ores.",
      },
      {
        title: "CFD Simulation",
        description:
          "OpenFOAM and ANSYS Fluent: geometry, boundary conditions, polyhedral meshing and convergence.",
      },
      {
        title: "Software & Applied AI",
        description:
          "Engineering systems in TypeScript and Python, service integration and MCP servers for LLMs.",
      },
      {
        title: "Data & Automation",
        description:
          "Python/pandas, R, SQL, Excel/VBA, Power BI and Tableau for reproducible operational reporting.",
      },
      {
        title: "Process Simulation",
        description:
          "Foundational METSIM and HSC Chemistry thermodynamic modeling for mass and energy balances.",
      },
      {
        title: "Projects & Research",
        description:
          "Experimental design, technical reporting and communication across industrial and academic teams.",
      },
    ],
  },
  about: {
    eyebrow: "03 / The approach",
    anchor: "about",
    heading: { lines: ["Engineering starts", "with a good"], accent: "question." },
    paragraphs: [
      "What happens inside a mineral, a flow or a dataset? Understanding comes first.",
      "I graduated in Metallurgical Engineering with highest distinction from Universidad de Concepción, with a focus on mineral processing.",
      "My experience spans experimental hydrometallurgical research at CODELCO, CFD studies of porous media and minihydrocyclones, and independent software development. I am interested in process engineering, engineering projects, simulation and applied analytics.",
      "Spanish native; estimated B2 English, with strong technical reading skills.",
    ],
  },
  projects: {
    eyebrow: "02 / Selected work",
    anchor: "projects",
    heading: { lines: ["From questions"], accent: "to projects." },
    ctaAll: "See all projects",
    open: "View project",
    empty: "Featured projects will be published here soon.",
    footnote:
      "Illustrations are conceptual. Project scopes and figures are sourced from my CV, not confidential results or live simulations.",
    artLabels: {
      grains: "MINERAL × SOLUTION",
      cyclone: "GEOMETRY × FLOW",
      control: "SHIFTS × CONTROL",
      bars: "SERIES × TREND",
      nodes: "TOOLS × AI",
      map: "TERRITORY × DATA",
      kinetics: "KINETICS × EQUILIBRIUM",
    },
    items: [
      {
        id: "en-1",
        href: "/proyectos/mojabilidad-infiltracion-minerales-oxidados",
        meta: "CODELCO · Undergraduate thesis · 2022–2023",
        title: "Wetting and infiltration in oxidized copper minerals",
        summary:
          "Experimental characterization of DGM and DRT minerals using XRF, XRD, BET, sessile drops and image processing. Eight 2D CFD simulations in OpenFOAM 10 explored capillarity and trapped air in porous media.",
        outcome:
          "Eight 2D CFD simulations tied to a reproducible experimental protocol that separates capillarity from trapped air.",
        tags: ["Hydrometallurgy", "OpenFOAM", "Experimental research"],
      },
      {
        id: "en-2",
        href: "/proyectos/minihidrociclones-en-serie",
        meta: "Universidad de Concepción · FONDECYT · 2024–2025",
        title: "Minihydrocyclones in series: geometry and separation",
        summary:
          "Twelve ANSYS Fluent simulations varying vortex finder and apex dimensions. Geometry preparation, meshing, boundary conditions and convergence tracking supported parametric comparison and technical reporting.",
        outcome:
          "Twelve geometries compared under one convergence criterion to size vortex finder and apex.",
        tags: ["ANSYS Fluent", "CFD", "Parametric analysis"],
      },
      {
        id: "en-3",
        href: "/proyectos/software-integracion-herramientas-ia",
        meta: "Independent development · 2026–present",
        title: "Software and AI tool integration",
        summary:
          "Web applications and prototypes in TypeScript and Python. MCP servers connect external resources and services with AI assistants, with an emphasis on modularity, documentation and maintainability.",
        outcome:
          "Modular, documented MCP servers ready to connect external services to assistants.",
        tags: ["Python", "TypeScript", "MCP"],
      },
    ],
  },
  career: {
    eyebrow: "Career",
    cta: "View full CV",
  },
  lab: {
    eyebrow: "05 / Explore the fundamentals",
    heading: "Digital laboratory",
    intro:
      "Interactive educational models for flotation kinetics, two-product mass balances and the copper Eh-pH diagram.",
    mode: "cta",
    ctaLabel: "Explore the laboratory (Spanish)",
    ctaHref: "/laboratorio",
    footnote:
      "Simplified educational models; application to operations requires specific validation.",
  },
  contact: {
    eyebrow: "04 / What comes next",
    id: "contacto",
    heading: { lines: ["A challenge", "we can tackle"], accent: "together?" },
    intro:
      "Open to roles in process engineering, projects, CFD and applied data analytics. Available for fieldwork and relocation within Chile.",
    cvLabel: "Full CV (Spanish)",
    panelHeading: "Let’s start a conversation.",
    panelIntro: "Send me an email with the role, project or technical challenge you have in mind.",
    useForm: false,
    ctaLabel: "Get in touch",
    ctaSubject: "Professional opportunity",
  },
};
