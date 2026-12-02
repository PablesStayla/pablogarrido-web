import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALLOWED_TARGETS,
  buildFactCorpus,
  buildSuggestionPrompt,
  type ContentSnapshot,
  factTokens,
  isAllowedField,
  MAX_SNAPSHOT_VALUE,
  MAX_SUGGESTIONS,
  parseSuggestions,
  pendingKey,
  snapshotKey,
  suggestConfig,
  truncateForSnapshot,
  unsupportedFacts,
} from "./suggest";

const snapshot: ContentSnapshot = [
  {
    target: "settings",
    targetId: 1,
    field: "tagline",
    value: "Soluciones metalúrgicas con datos.",
  },
  { target: "projects", targetId: 3, field: "summary", value: "Dashboard de flotación." },
];

const validItem = {
  kind: "seo",
  target: "settings",
  targetId: 1,
  field: "tagline",
  title: "Tagline más específico",
  rationale: "Describe mejor la propuesta de valor",
  suggestedValue: "Ingeniería de procesos mineros con datos que deciden.",
};

describe("suggestConfig", () => {
  beforeEach(() => vi.unstubAllEnvs());
  afterEach(() => vi.unstubAllEnvs());

  it("devuelve null sin ninguna clave", () => {
    vi.stubEnv("LLM_API_KEY", "");
    vi.stubEnv("AI_SUGGEST_API_KEY", "");
    expect(suggestConfig()).toBeNull();
  });
  it("usa LLM_API_KEY con defaults de Gemini", () => {
    vi.stubEnv("LLM_API_KEY", "k");
    vi.stubEnv("AI_SUGGEST_API_KEY", "");
    const config = suggestConfig();
    expect(config?.baseUrl).toBe("https://generativelanguage.googleapis.com/v1beta/openai");
    expect(config?.model).toBe("gemini-3.5-flash");
  });
  it("prioriza AI_SUGGEST_* sobre LLM_* (p. ej. NVIDIA NIM)", () => {
    vi.stubEnv("LLM_API_KEY", "llm-key");
    vi.stubEnv("LLM_BASE_URL", "https://api.openai.com/v1");
    vi.stubEnv("LLM_MODEL", "");
    vi.stubEnv("AI_SUGGEST_API_KEY", "nvapi-123");
    vi.stubEnv("AI_SUGGEST_BASE_URL", "https://integrate.api.nvidia.com/v1/");
    vi.stubEnv("AI_SUGGEST_MODEL", "meta/llama-3.3-70b-instruct");
    const config = suggestConfig();
    expect(config?.apiKey).toBe("nvapi-123");
    expect(config?.baseUrl).toBe("https://integrate.api.nvidia.com/v1");
    expect(config?.model).toBe("meta/llama-3.3-70b-instruct");
  });
  it("respeta LLM_BASE_URL/LLM_MODEL cuando no hay override", () => {
    vi.stubEnv("LLM_API_KEY", "k");
    vi.stubEnv("AI_SUGGEST_API_KEY", "");
    vi.stubEnv("AI_SUGGEST_BASE_URL", "");
    vi.stubEnv("AI_SUGGEST_MODEL", "");
    vi.stubEnv("LLM_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("LLM_MODEL", "llama-3.3-70b-versatile");
    expect(suggestConfig()?.model).toBe("llama-3.3-70b-versatile");
  });
});

describe("truncateForSnapshot", () => {
  it("corta textos largos con elipsis", () => {
    const long = "a".repeat(MAX_SNAPSHOT_VALUE + 10);
    const out = truncateForSnapshot(long);
    expect(out.length).toBe(MAX_SNAPSHOT_VALUE + 1);
    expect(out.endsWith("…")).toBe(true);
  });
});

describe("isAllowedField", () => {
  it("acepta campos whitelist y rechaza el resto", () => {
    expect(isAllowedField("settings", "tagline")).toBe(true);
    expect(isAllowedField("courses", "landingMd")).toBe(true);
    expect(isAllowedField("courses", "priceClp")).toBe(false);
    expect(isAllowedField("lessons", "contentMd")).toBe(false);
    expect(isAllowedField("users", "passwordHash")).toBe(false);
  });
});

describe("parseSuggestions", () => {
  it("acepta un payload válido y adjunta el valor actual", () => {
    const { suggestions, rejected } = parseSuggestions(JSON.stringify([validItem]), snapshot);
    expect(rejected).toBe(0);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].currentValue).toBe("Soluciones metalúrgicas con datos.");
    expect(suggestions[0].targetId).toBe(1);
  });

  it("tolera prosa alrededor del array JSON", () => {
    const raw = `Aquí tienes las propuestas:\n${JSON.stringify([validItem])}\n¡Listo!`;
    const { suggestions } = parseSuggestions(raw, snapshot);
    expect(suggestions).toHaveLength(1);
  });

  it("rechaza basura sin lanzar", () => {
    expect(parseSuggestions("no-json", snapshot).suggestions).toEqual([]);
    expect(parseSuggestions('{"a":1}', snapshot).suggestions).toEqual([]);
    expect(parseSuggestions("[1,2,3]", snapshot).rejected).toBeGreaterThan(0);
  });

  it("descarta campos fuera de whitelist y tablas desconocidas", () => {
    const bad = [
      { ...validItem, field: "priceClp" },
      { ...validItem, target: "users" },
      { ...validItem, field: "email" }, // settings no expone email a la IA
    ];
    const { suggestions } = parseSuggestions(JSON.stringify(bad), snapshot);
    expect(suggestions).toEqual([]);
  });

  it("descarta propuestas cuyo targetId no está en el snapshot (anti-alucinación)", () => {
    const hallucinated = { ...validItem, target: "projects", targetId: 999, field: "summary" };
    const { suggestions } = parseSuggestions(JSON.stringify([hallucinated]), snapshot);
    expect(suggestions).toEqual([]);
  });

  it("fuerza targetId=1 para settings", () => {
    const weird = { ...validItem, targetId: 7 };
    const { suggestions } = parseSuggestions(JSON.stringify([weird]), snapshot);
    expect(suggestions[0]?.targetId).toBe(1);
  });

  it("descarta propuestas idénticas al valor actual", () => {
    const same = { ...validItem, suggestedValue: "Soluciones metalúrgicas con datos." };
    const { suggestions } = parseSuggestions(JSON.stringify([same]), snapshot);
    expect(suggestions).toEqual([]);
  });

  it("deduplica dentro del lote", () => {
    const { suggestions } = parseSuggestions(JSON.stringify([validItem, validItem]), snapshot);
    expect(suggestions).toHaveLength(1);
  });

  it("respeta el tope de sugerencias", () => {
    const many = Array.from({ length: MAX_SUGGESTIONS + 6 }, (_, i) => ({
      ...validItem,
      title: `Propuesta ${i}`,
      suggestedValue: `Tagline mejorado número ${i}`,
    }));
    const { suggestions } = parseSuggestions(JSON.stringify(many), snapshot);
    expect(suggestions.length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
  });

  it("un ítem malo no tumba a los buenos", () => {
    const batch = [{ kind: "seo" }, validItem, "basura"];
    const { suggestions } = parseSuggestions(JSON.stringify(batch), snapshot);
    expect(suggestions).toHaveLength(1);
  });
});

describe("buildSuggestionPrompt", () => {
  it("incluye las reglas de formato y el snapshot", () => {
    const { system, user } = buildSuggestionPrompt(snapshot);
    expect(system).toContain("ÚNICAMENTE un array JSON");
    expect(system).toMatch(/inventes datos/i);
    expect(user).toContain("Soluciones metalúrgicas con datos.");
    expect(user).toContain(snapshotKey("projects", 3, "summary").split(":")[0]);
  });
});

describe("pendingKey", () => {
  it("es estable e independiente del orden de campos", () => {
    expect(pendingKey({ ...validItem })).toBe(pendingKey({ ...validItem }));
    expect(pendingKey(validItem)).not.toBe(pendingKey({ ...validItem, field: "title" }));
  });
});

describe("ALLOWED_TARGETS", () => {
  it("nunca expone campos sensibles", () => {
    for (const fields of Object.values(ALLOWED_TARGETS)) {
      for (const field of fields) {
        expect(field).not.toMatch(/price|password|email|fileName|slug|file/i);
      }
    }
  });
});

// Casos reales de producción (2026-11-30): textos del sitio y propuestas que la
// IA generó. Las que inventaban datos deben caer; las legítimas, pasar.
describe("guardia anti-invención (casos reales)", () => {
  const sitio: ContentSnapshot = [
    {
      target: "settings",
      targetId: 1,
      field: "aboutP2",
      value:
        "Lo que comenzó ayudando a mis compañeros me llevó a mi primera ayudantía. Después vinieron la investigación experimental en CODELCO, la simulación CFD y el desarrollo de herramientas digitales para analizar problemas complejos.",
    },
    {
      target: "settings",
      targetId: 1,
      field: "aboutP3",
      value:
        "Hoy conecto ingeniería metalúrgica, programación, datos e inteligencia artificial para automatizar tareas repetitivas.",
    },
    {
      target: "projects",
      targetId: 2,
      field: "summary",
      value:
        "12 simulaciones en ANSYS Fluent variando vortex finder y apex, para el proyecto FONDECYT de minihidrociclones.",
    },
    {
      target: "projects",
      targetId: 5,
      field: "summary",
      value:
        "Plataforma de analítica industrial basada en Python, SQLite y React. Calcula indicadores operacionales.",
    },
    { target: "skills", targetId: 22, field: "name", value: "Próximo aprendizaje: JKSimMet" },
  ];
  const corpus = buildFactCorpus(sitio);
  const propuesta = (field: string, targetId: number, target: string, value: string) => ({
    kind: "copy",
    target,
    targetId,
    field,
    title: "Propuesta",
    rationale: "Mejora",
    suggestedValue: value,
  });

  it("detecta cifras y siglas nuevas, y tolera las que ya existen", () => {
    expect(factTokens("desarrollé 20+ simulaciones CFD con KPIs en 2025")).toEqual([
      "20+",
      "cfd",
      "kpis",
      "2025",
    ]);
    expect(unsupportedFacts("12 simulaciones en ANSYS Fluent", corpus)).toEqual([]);
    expect(unsupportedFacts("desarrollé 20+ simulaciones CFD", corpus)).toEqual(["20+"]);
    expect(unsupportedFacts("calcula KPIs operacionales", corpus)).toEqual(["kpis"]);
  });

  it("descarta las propuestas reales que inventaban datos", () => {
    const inventadas = [
      // #5: «20+» no existe en el sitio (eran 8 + 12).
      propuesta(
        "aboutP2",
        1,
        "settings",
        "Colaboré en investigación experimental en CODELCO y desarrollé 20+ simulaciones CFD en ANSYS Fluent para proyectos FONDECYT.",
      ),
      // #9: KPIs inventados.
      propuesta(
        "summary",
        5,
        "projects",
        "Plataforma de analítica industrial (Python, SQLite, React). Calcula KPIs operacionales (ley, recuperación, tonelaje) en tiempo real.",
      ),
      // #1: settings.title ya no es editable por la IA.
      propuesta("title", 1, "settings", "Pablo Garrido – Ingeniero Civil Metalúrgico"),
    ];
    const { suggestions, rejected } = parseSuggestions(JSON.stringify(inventadas), sitio);
    expect(suggestions).toEqual([]);
    expect(rejected).toBe(3);
  });

  it("acepta las propuestas reales legítimas", () => {
    const legitimas = [
      // #6: «IA» (dos letras) es vocabulario común, no un dato nuevo.
      propuesta(
        "aboutP3",
        1,
        "settings",
        "Hoy conecto ingeniería metalúrgica, programación, datos e IA para automatizar tareas repetitivas. ¿Tienes un reto de proceso o datos? Hablemos.",
      ),
      // #10: «JKSimMet» ya figura en el valor actual.
      propuesta("name", 22, "skills", "JKSimMet (en formación)"),
    ];
    const { suggestions, rejected } = parseSuggestions(JSON.stringify(legitimas), sitio);
    expect(rejected).toBe(0);
    expect(suggestions.map((suggestion) => suggestion.field)).toEqual(["aboutP3", "name"]);
  });

  it("settings.title queda fuera de la whitelist", () => {
    expect(isAllowedField("settings", "title")).toBe(false);
    expect(isAllowedField("settings", "tagline")).toBe(true);
  });

  it("el prompt prohíbe explícitamente cifras, resultados y KPIs inventados", () => {
    const { system } = buildSuggestionPrompt(sitio);
    expect(system).toMatch(/no añadas cifras/i);
    expect(system).toMatch(/KPIs/);
    expect(system).toMatch(/se descartan automáticamente/);
  });
});
