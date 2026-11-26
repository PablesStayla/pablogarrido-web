import { describe, expect, it } from "vitest";
import {
  buildAccessibilityInitScript,
  parseReduceMotion,
  parseTextSize,
  TEXT_SIZE_SCALE,
} from "@/lib/accessibility";

describe("parseTextSize", () => {
  it("acepta solo los tamaños conocidos y usa normal en otro caso", () => {
    expect(parseTextSize("large")).toBe("large");
    expect(parseTextSize(" xlarge ")).toBe("xlarge");
    expect(parseTextSize("huge")).toBe("normal");
    expect(parseTextSize(null)).toBe("normal");
    expect(parseTextSize(undefined)).toBe("normal");
  });
});

describe("parseReduceMotion", () => {
  it("solo 'on' activa el override; cualquier otro valor sigue al sistema", () => {
    expect(parseReduceMotion("on")).toBe(true);
    expect(parseReduceMotion("")).toBe(false);
    expect(parseReduceMotion("off")).toBe(false);
    expect(parseReduceMotion(null)).toBe(false);
  });
});

describe("buildAccessibilityInitScript", () => {
  it("genera JavaScript válido que referencia las claves y las escalas", () => {
    const script = buildAccessibilityInitScript();
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain("pegm-text-size");
    expect(script).toContain("pegm-reduce-motion");
    expect(script).toContain(TEXT_SIZE_SCALE.xlarge);
  });
});

describe("buildAccessibilityInitScript: valores guardados", () => {
  const ejecutar = (guardado: Record<string, string>) => {
    const root = { dataset: {} as Record<string, string>, style: { fontSize: "" } };
    const storage = { getItem: (clave: string) => guardado[clave] ?? null };
    new Function("document", "localStorage", buildAccessibilityInitScript())(
      { documentElement: root },
      storage,
    );
    return root;
  };

  it("aplica tamaño y movimiento guardados", () => {
    const root = ejecutar({ "pegm-text-size": " large ", "pegm-reduce-motion": "on" });
    expect(root.dataset).toEqual({ textSize: "large", motion: "reduce" });
    expect(root.style.fontSize).toBe(TEXT_SIZE_SCALE.large);
  });

  it("ignora tamaños desconocidos, incluidas claves heredadas de Object", () => {
    for (const valor of ["huge", "constructor", "__proto__", "toString", ""]) {
      const root = ejecutar({ "pegm-text-size": valor });
      expect(root.dataset).toEqual({ textSize: "normal" });
      expect(root.style.fontSize).toBe(TEXT_SIZE_SCALE.normal);
    }
  });

  it("si localStorage lanza, deja los valores por defecto sin romper la página", () => {
    const root = { dataset: {} as Record<string, string>, style: { fontSize: "" } };
    const bloqueado = {
      getItem: () => {
        throw new Error("bloqueado");
      },
    };
    new Function("document", "localStorage", buildAccessibilityInitScript())(
      { documentElement: root },
      bloqueado,
    );
    expect(root.dataset).toEqual({ textSize: "normal" });
  });
});
