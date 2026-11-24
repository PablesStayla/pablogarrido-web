/**
 * Actividades académicas y complementarias del CV de Pablo Garrido.
 *
 * Incluye docencia universitaria (5 asignaturas UdeC), gobernanza estudiantil,
 * gestión y Seminario de Minería (SEMIN) y mentoría entre pares.
 * Sin datos personales de terceros, sin folios internos y con logros enfocados
 * en entregables, estándares técnicos e impacto verificable.
 */

export type ComplementaryCategory = "docencia" | "gobernanza" | "gestion" | "mentoria";

export type SkillKind = "technical" | "soft";

export type ComplementaryActivity = {
  id: string;
  category: ComplementaryCategory;
  period: string;
  role: string;
  organization: string;
  location: string;
  /** Código de asignatura UdeC cuando corresponde a docencia. */
  courseCode?: string;
  /** Modalidad o alcance operativo verificable del rol. */
  scopeMetric: string;
  /** Respaldo documental general si corresponde (sin nombres propios ni folios). */
  backing?: string;
  functions: string[];
  achievements: string[];
  technicalSkills: string[];
  softSkills: string[];
};

export type ComplementaryCategoryMeta = {
  id: ComplementaryCategory;
  label: string;
  shortLabel: string;
  description: string;
};

export const COMPLEMENTARY_CATEGORIES: ComplementaryCategoryMeta[] = [
  {
    id: "docencia",
    label: "Docencia universitaria",
    shortLabel: "Docencia UdeC",
    description:
      "Ayudantías en 5 asignaturas de Ingeniería Metalúrgica (software de ingeniería, concentración, cinética, flotación e hidrometalurgia).",
  },
  {
    id: "gobernanza",
    label: "Gobernanza y representación",
    shortLabel: "Gobernanza",
    description:
      "Procesos eleccionarios, coordinación curricular ante dirección docente y representación generacional.",
  },
  {
    id: "gestion",
    label: "Gestión y SEMIN",
    shortLabel: "Gestión y SEMIN",
    description: "Seminario de Minería UdeC (SEMIN) y comisiones académica y de difusión CEEDIMET.",
  },
  {
    id: "mentoria",
    label: "Mentoría",
    shortLabel: "Mentoría",
    description: "Acompañamiento a estudiantes de primer ingreso en su inserción universitaria.",
  },
];

export const COMPLEMENTARY_ACTIVITIES: ComplementaryActivity[] = [
  {
    id: "asi-542332",
    category: "docencia",
    period: "Sep 2020 — Ago 2021",
    role: "Ayudante — Aplicación de Software de Ingeniería (ASI)",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    courseCode: "Cód. 542332",
    scopeMetric: "Sesiones teórico-prácticas",
    functions: [
      "Conducción de ayudantías prácticas de programación científica y simulación en MATLAB/Octave, HSC Chemistry y Excel/VBA.",
      "Elaboración de guías de métodos numéricos, ecuaciones diferenciales y modelación termoquímica aplicada a procesos.",
      "Evaluación técnica de entregas y certámenes con retroalimentación metodológica orientada a buenas prácticas de código.",
    ],
    achievements: [
      "Estandarización de plantillas reproducibles en Excel/VBA y scripts en MATLAB para resolver balances metalúrgicos sin errores manuales.",
      "Consolidación de pautas de evaluación con criterios verificables de trazabilidad numérica y documentación de modelos.",
    ],
    technicalSkills: ["MATLAB / Octave", "HSC Chemistry", "Excel / VBA", "Métodos numéricos"],
    softSkills: [
      "Docencia técnica",
      "Comunicación didáctica",
      "Retroalimentación",
      "Planificación",
    ],
  },
  {
    id: "concentracion-542335",
    category: "docencia",
    period: "Sep 2021 — Dic 2021",
    role: "Ayudante — Concentración Gravitacional y Magnética",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    courseCode: "Cód. 542335",
    scopeMetric: "Laboratorios de separación física",
    functions: [
      "Conducción de laboratorios de concentración gravitacional, centrífuga y magnética con énfasis en balances metalúrgicos.",
      "Supervisión operativa de ensayos en mesa vibratoria, separador magnético de baja intensidad y jigs.",
      "Revisión de informes experimentales verificando consistencia de balances de masa, ley y recuperación.",
    ],
    achievements: [
      "Ejecución continua de campañas experimentales cumpliendo protocolos de seguridad operacional (HSE) y operación de equipos.",
      "Estandarización de criterios QA/QC para validar cierres de balance y análisis comparativo en informes técnicos.",
    ],
    technicalSkills: [
      "Concentración gravitacional y magnética",
      "Balances metalúrgicos",
      "Mesa vibratoria y jigs",
    ],
    softSkills: ["Liderazgo en laboratorio", "Pensamiento crítico", "Seguridad operacional"],
  },
  {
    id: "cinetica-542336",
    category: "docencia",
    period: "Sep 2021 — Dic 2021",
    role: "Ayudante — Cinética de Procesos Metalúrgicos",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    courseCode: "Cód. 542336",
    scopeMetric: "Laboratorios de electroquímica",
    functions: [
      "Dirección de prácticas de cinética química heterogénea y electroquímica aplicada a procesos metalúrgicos.",
      "Capacitación en operación de potenciostatos para levantar curvas de polarización, ley de Tafel y diagramas de Evans.",
      "Auditoría técnica de cálculos cinéticos, ajuste de curvas y discusión experimental en reportes de laboratorio.",
    ],
    achievements: [
      "Implementación de pauta estructurada para montaje electroquímico y registro controlado de variables experimentales.",
      "Mejora en la trazabilidad de datos, representación gráfica e interpretación cuantitativa de ensayos cinéticos.",
    ],
    technicalSkills: ["Cinética heterogénea", "Electroquímica", "Potenciostatos", "Tafel y Evans"],
    softSkills: ["Rigor analítico", "Evaluación objetiva", "Comunicación didáctica"],
  },
  {
    id: "flotacion-542401",
    category: "docencia",
    period: "Sep 2021 — Dic 2021",
    role: "Ayudante — Flotación",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    courseCode: "Cód. 542401",
    scopeMetric: "Cátedra y laboratorio",
    functions: [
      "Conducción de laboratorios de flotación por espuma, dosificación de reactivos y operación de celdas mecánicas y de columna.",
      "Diseño de problemas de cátedra sobre química de superficie, selectividad e interacción partícula–burbuja.",
      "Evaluación cuantitativa de informes enfocados en curvas recuperación–ley y control de variables de operación.",
    ],
    achievements: [
      "Alineamiento directo entre ejercicios de cátedra y pruebas de laboratorio para interpretar curvas recuperación–ley con criterio de planta.",
      "Estandarización de listas de verificación para preparación de reactivos y control de pH, aireación y tiempos de colección.",
    ],
    technicalSkills: [
      "Flotación por espuma",
      "Celdas mecánicas y columna",
      "Química de superficie",
      "Balances metalúrgicos",
    ],
    softSkills: ["Docencia técnica", "Rigor analítico", "Gestión del tiempo"],
  },
  {
    id: "hidrometalurgia-542402",
    category: "docencia",
    period: "Sep 2021 — Dic 2021",
    role: "Ayudante — Hidrometalurgia",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    courseCode: "Cód. 542402",
    scopeMetric: "Laboratorios de lixiviación",
    functions: [
      "Conducción de ensayos de cinética de lixiviación de minerales oxidados de cobre en medio ácido (H₂SO₄).",
      "Supervisión del manejo seguro de reactivos químicos, control de variables de proceso y muestreo sistemático.",
      "Revisión de informes técnicos evaluando rigor experimental, balances y calidad de redacción ingenieril.",
    ],
    achievements: [
      "Ejecución de campañas de lixiviación ácida con cero incidentes bajo protocolos estrictos de seguridad química y orden en laboratorio.",
      "Homologación de formatos de registro experimental para facilitar el análisis cinético y comparación entre condiciones operacionales.",
    ],
    technicalSkills: ["Hidrometalurgia", "Cinética de lixiviación", "Control experimental"],
    softSkills: ["Seguridad operacional", "Organización metódica", "Retroalimentación"],
  },
  {
    id: "tricel-dimet",
    category: "gobernanza",
    period: "Ago 2022 — Jul 2023",
    role: "Presidente del Tribunal Calificador de Elecciones (TRICEL-DIMET)",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    scopeMetric: "Padrón > 300 personas · 85 % asistencia debate",
    functions: [
      "Planificación, dirección y fiscalización del proceso eleccionario departamental con 2 listas postulantes.",
      "Diseño y moderación del primer debate presidencial formal del centro de estudiantes.",
      "Coordinación logística de votación presencial, mesas receptoras, escrutinio público y acta de proclamación.",
    ],
    achievements: [
      "Cierre de proceso electoral para un padrón superior a 300 personas con escrutinio público auditable y cero reclamos formales.",
      "Implementación del primer debate formal del departamento, alcanzando ~85 % de asistencia y mayor transparencia de propuestas.",
    ],
    technicalSkills: ["Planificación logística", "Fiscalización de procesos", "Trazabilidad"],
    softSkills: ["Liderazgo imparcial", "Gobernanza y ética", "Resolución de conflictos"],
  },
  {
    id: "consejo-carrera",
    category: "gobernanza",
    period: "Oct 2021 — Jun 2022",
    role: "Integrante del Consejo de Carrera de Ingeniería Civil Metalúrgica",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    scopeMetric: "Comité técnico-docente",
    functions: [
      "Representación estudiantil ante la dirección docente en sesiones de coordinación curricular y planificación semestral.",
      "Análisis de carga académica, secuenciación de asignaturas críticas, criterios de evaluación y convalidaciones.",
      "Sistematización de acuerdos y propuestas de mejora continua entre cuerpo docente y estudiantes.",
    ],
    achievements: [
      "Consolidación de propuestas estructuradas ante dirección de carrera para equilibrar la carga en asignaturas troncales.",
      "Gestión rigurosa y confidencial en mesas de decisión curricular junto a dirección y comité docente.",
    ],
    technicalSkills: ["Análisis curricular", "Documentación institucional"],
    softSkills: ["Negociación institucional", "Criterio ético", "Pensamiento crítico"],
  },
  {
    id: "delegado-generacional",
    category: "gobernanza",
    period: "Ago 2020 — Jul 2022",
    role: "Delegado Generacional IC Metalúrgica — CEEDIMET",
    organization: "Centro de Estudiantes (CEEDIMET), UdeC",
    location: "Concepción, Chile",
    scopeMetric: "Gestión continua de 2 años",
    functions: [
      "Coordinación directa entre la directiva de CEEDIMET y una generación de 60 estudiantes en temas académicos y logísticos.",
      "Vocería en asambleas departamentales levantando diagnósticos de carga y necesidades de infraestructura docente.",
      "Diseño y administración de un calendario unificado de entregas, laboratorios y evaluaciones semestrales.",
    ],
    achievements: [
      "Implementación de calendario compartido de evaluaciones que redujo choques de fechas y ordenó la planificación semestral.",
      "Continuidad de representación durante 2 años consecutivos canalizando acuerdos entre estudiantes y coordinación docente.",
    ],
    technicalSkills: ["Planificación operativa", "Gestión de información"],
    softSkills: ["Vocería", "Escucha activa", "Mediación", "Trabajo en equipo"],
  },
  {
    id: "semin-udec",
    category: "gestion",
    period: "Ago 2020 — Jun 2022",
    role: "Comité Organizador y Panelista — Seminario de Minería UdeC (SEMIN)",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    scopeMetric: "150 asistentes · Ediciones 2020 y 2021",
    functions: [
      "Gestión de agenda y vinculación con expositores, ejecutivos y especialistas de la industria minera.",
      "Elaboración de propuestas de auspicio, mantención del sitio web oficial y coordinación logística del evento.",
      "Moderación de paneles técnicos y participación como panelista en vinculación academia–industria.",
    ],
    achievements: [
      "Ejecución exitosa de dos ediciones consecutivas (2020 y 2021) convocando a 150 asistentes del ecosistema minero y universitario.",
      "Integración de agenda técnica, portal informativo y logística operativa con cumplimiento íntegro del programa.",
    ],
    technicalSkills: ["Gestión de eventos técnicos", "Edición web", "Propuestas comerciales"],
    softSkills: ["Oratoria y moderación", "Gestión de stakeholders", "Trabajo en equipo"],
  },
  {
    id: "comision-academica-ceedimet",
    category: "gestion",
    period: "Ago 2021 — Jul 2022",
    role: "Comisión Académica y Bienestar — CEEDIMET",
    organization: "Centro de Estudiantes (CEEDIMET), UdeC",
    location: "Concepción, Chile",
    scopeMetric: "Comunidad > 200 estudiantes",
    functions: [
      "Estructuración y mantención de repositorios centralizados de material técnico, guías de toma de ramos y pautas.",
      "Organización y coordinación de talleres técnicos en línea, incluyendo Excel aplicado a ingeniería.",
      "Implementación de redes de consulta técnica y apoyo entre generaciones de la carrera.",
    ],
    achievements: [
      "Centralización de un repositorio académico reutilizable que benefició a más de 200 estudiantes de la carrera.",
      "Ejecución de talleres de Excel aplicado a ingeniería reforzando competencias prácticas de análisis de datos.",
    ],
    technicalSkills: ["Excel aplicado a ingeniería", "Gestión documental digital"],
    softSkills: ["Organización comunitaria", "Proactividad", "Liderazgo colaborativo"],
  },
  {
    id: "comision-difusion-ceedimet",
    category: "gestion",
    period: "Ago 2020 — Jun 2021",
    role: "Comisión de Difusión — CEEDIMET",
    organization: "Centro de Estudiantes (CEEDIMET), UdeC",
    location: "Concepción, Chile",
    scopeMetric: "Canales digitales DIMET",
    functions: [
      "Administración editorial de canales oficiales (Instagram y Discord) para convocatorias, congresos y charlas técnicas.",
      "Diseño de boletines informativos y campañas de difusión para actividades del departamento.",
      "Normalización de bases de datos de contacto y calendario comunicacional del centro de estudiantes.",
    ],
    achievements: [
      "Sistematización del flujo de publicaciones departamentales asegurando difusión oportuna de seminarios y plazos académicos.",
      "Activación de servidor comunitario en Discord facilitando intercambio técnico transversal entre generaciones.",
    ],
    technicalSkills: ["Gestión de canales digitales", "Bases de datos informativas"],
    softSkills: ["Comunicación clara", "Constancia operativa", "Trabajo en equipo"],
  },
  {
    id: "padrino-tutor",
    category: "mentoria",
    period: "2021 — 2023",
    role: "Padrino Tutor Estudiantil de 1er Año — IC Metalúrgica",
    organization: "Depto. de Ingeniería Metalúrgica, UdeC",
    location: "Concepción, Chile",
    scopeMetric: "3 años académicos (2021–2023)",
    functions: [
      "Inducción de estudiantes de primer ingreso en metodologías de estudio, planificación semestral y plataformas UdeC.",
      "Resolución continua de consultas académicas y curación de material introductorio en repositorios compartidos.",
      "Derivación temprana de necesidades de integración hacia redes de apoyo y comisiones de la carrera.",
    ],
    achievements: [
      "Acompañamiento sostenido durante tres cohortes consecutivas (2021–2023) facilitando la adaptación al primer año de ingeniería.",
      "Consolidación de una biblioteca introductoria en Google Drive reutilizada por nuevas generaciones.",
    ],
    technicalSkills: ["Curación documental", "Plataformas académicas"],
    softSkills: ["Mentoría entre pares", "Empatía", "Escucha activa"],
  },
];

export type ComplementaryFilter = {
  category: ComplementaryCategory | "all";
  skillKind: SkillKind;
  skill: string | null;
};

export type SkillCount = {
  name: string;
  count: number;
};

export type ComplementaryStats = {
  totalActivities: number;
  teachingCourses: number;
  categoriesCovered: number;
  uniqueTechnicalSkills: number;
  uniqueSoftSkills: number;
};

function matchesSkill(item: ComplementaryActivity, kind: SkillKind, skill: string | null): boolean {
  if (!skill) return true;
  const list = kind === "technical" ? item.technicalSkills : item.softSkills;
  return list.includes(skill);
}

/** Filtra actividades complementarias por categoría y habilidad técnica o blanda. */
export function filterComplementaryActivities(
  activities: ComplementaryActivity[],
  filter: ComplementaryFilter,
): ComplementaryActivity[] {
  return activities.filter((item) => {
    const categoryOk = filter.category === "all" || item.category === filter.category;
    return categoryOk && matchesSkill(item, filter.skillKind, filter.skill);
  });
}

function countSkills(lists: string[][]): SkillCount[] {
  const counts = new Map<string, number>();
  for (const list of lists) {
    for (const skill of list) {
      counts.set(skill, (counts.get(skill) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
}

/** Construye índices ordenados por frecuencia de habilidades técnicas y blandas. */
export function collectSkillIndex(activities: ComplementaryActivity[]): {
  technical: SkillCount[];
  soft: SkillCount[];
} {
  return {
    technical: countSkills(activities.map((a) => a.technicalSkills)),
    soft: countSkills(activities.map((a) => a.softSkills)),
  };
}

/** Calcula indicadores verificables de resumen sobre las actividades complementarias. */
export function summarizeComplementaryStats(
  activities: ComplementaryActivity[],
): ComplementaryStats {
  const teachingCourses = activities.filter((a) => a.category === "docencia").length;
  const categoriesCovered = new Set(activities.map((a) => a.category)).size;
  const { technical, soft } = collectSkillIndex(activities);
  return {
    totalActivities: activities.length,
    teachingCourses,
    categoriesCovered,
    uniqueTechnicalSkills: technical.length,
    uniqueSoftSkills: soft.length,
  };
}

export function categoryLabel(category: ComplementaryCategory): string {
  return COMPLEMENTARY_CATEGORIES.find((c) => c.id === category)?.shortLabel ?? category;
}
