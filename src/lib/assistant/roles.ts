export type AssistantRole = "portfolio" | "tutor" | "recruiter";
export type AssistantSpeed = "standard" | "fast";

export type GeminiChatModel = "gemini-4-hydrogen" | "gemini-3.1-flash-lite";

export type AssistantRoleConfig = {
  id: AssistantRole;
  labelEs: string;
  labelEn: string;
  taglineEs: string;
  taglineEn: string;
  instructionEs: string;
  instructionEn: string;
};

export const ASSISTANT_ROLES: Record<AssistantRole, AssistantRoleConfig> = {
  portfolio: {
    id: "portfolio",
    labelEs: "Portafolio",
    labelEn: "Portfolio",
    taglineEs: "Proyectos, CV y contacto",
    taglineEn: "Projects, CV & contact",
    instructionEs:
      "ROL ACTIVO — ASISTENTE DE PORTAFOLIO: Responde consultas sobre la trayectoria, proyectos, cursos, CV y disponibilidad de Pablo Garrido de forma clara, cercana y verificable.",
    instructionEn:
      "ACTIVE ROLE — PORTFOLIO ASSISTANT: Answer questions about Pablo Garrido's background, projects, courses, CV and availability clearly and accurately.",
  },
  tutor: {
    id: "tutor",
    labelEs: "Tutor metalúrgico",
    labelEn: "Metallurgy tutor",
    taglineEs: "Flotación, balances, Eh-pH y CFD",
    taglineEn: "Flotation, balances, Eh-pH & CFD",
    instructionEs:
      "ROL ACTIVO — TUTOR DE INGENIERÍA METALÚRGICA: Explica conceptos de flotación cinética, balances de masa a dos productos, diagramas Eh-pH del cobre, minihidrociclones y modelamiento CFD con rigor didáctico y sugiere experimentar en /laboratorio cuando aporte.",
    instructionEn:
      "ACTIVE ROLE — METALLURGICAL ENGINEERING TUTOR: Explain flotation kinetics, two-product mass balances, copper Eh-pH diagrams, minihydrocyclones and CFD modeling clearly and suggest trying /laboratorio when helpful.",
  },
  recruiter: {
    id: "recruiter",
    labelEs: "Reclutadores",
    labelEn: "Recruiter brief",
    taglineEs: "Síntesis ejecutiva para selección",
    taglineEn: "Executive hiring summary",
    instructionEs:
      "ROL ACTIVO — ASESOR PARA RECLUTADORES: Entrega síntesis directas, orientadas a impacto y competencias verificables (CODELCO, UdeC FONDECYT, CFD OpenFOAM/ANSYS Fluent, TypeScript/Python), indicando cómo revisar el CV en /cv o contactar directamente.",
    instructionEn:
      "ACTIVE ROLE — RECRUITER BRIEFING ASSISTANT: Provide concise, impact-oriented summaries of Pablo's verified experience (CODELCO, UdeC FONDECYT, CFD OpenFOAM/ANSYS Fluent, TypeScript/Python) and link to /cv or direct contact.",
  },
};

export const ASSISTANT_ROLE_LIST: readonly AssistantRoleConfig[] = [
  ASSISTANT_ROLES.portfolio,
  ASSISTANT_ROLES.tutor,
  ASSISTANT_ROLES.recruiter,
];

/**
 * Selecciona el modelo Gemini según el modo de respuesta solicitado:
 * - "standard" -> gemini-4-hydrogen (tareas generales y conversación equilibrada)
 * - "fast"     -> gemini-3.1-flash-lite (respuestas rápidas)
 */
export function modelForAssistantSpeed(speed: AssistantSpeed): GeminiChatModel {
  return speed === "fast" ? "gemini-3.1-flash-lite" : "gemini-4-hydrogen";
}

/**
 * Combina el brief factual del portafolio (con RAG opcional) con las directivas
 * del rol seleccionado para la systemInstruction de Gemini.
 */
export function composeSystemInstruction({
  role,
  brief,
  english,
}: {
  role: AssistantRole;
  brief: string;
  english: boolean;
}): string {
  const config = ASSISTANT_ROLES[role] ?? ASSISTANT_ROLES.portfolio;
  const directive = english ? config.instructionEn : config.instructionEs;
  return `${brief}\n\n${directive}`;
}
