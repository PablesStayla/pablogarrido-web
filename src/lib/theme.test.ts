import { describe, expect, it } from "vitest";
import { buildThemeInitScript, parseStoredTheme, resolveTheme } from "@/lib/theme";

type MockRoot = {
  classes: Set<string>;
  classList: { toggle: (name: string, force?: boolean) => boolean };
  dataset: Record<string, string>;
  style: { colorScheme: string };
};

function runInitScript(options: {
  storedTheme?: string | null;
  storedDensity?: string | null;
  throwStorage?: boolean;
  prefersDark?: boolean;
  includeAdminDensity?: boolean;
}): MockRoot {
  const classes = new Set<string>();
  const root: MockRoot = {
    classes,
    classList: {
      toggle(name: string, force?: boolean) {
        const shouldAdd = force ?? !classes.has(name);
        if (shouldAdd) classes.add(name);
        else classes.delete(name);
        return shouldAdd;
      },
    },
    dataset: {},
    style: { colorScheme: "" },
  };

  const storage = {
    getItem(key: string) {
      if (options.throwStorage) throw new Error("SecurityError");
      if (key === "theme") return options.storedTheme ?? null;
      if (key === "admin-density") return options.storedDensity ?? null;
      return null;
    },
  };

  const mockWindow = {
    matchMedia: () => ({ matches: Boolean(options.prefersDark) }),
  };

  const script = buildThemeInitScript({ includeAdminDensity: options.includeAdminDensity });
  const execute = new Function("document", "localStorage", "window", script);
  execute({ documentElement: root }, storage, mockWindow);
  return root;
}

describe("theme", () => {
  it("valida únicamente los valores 'light' y 'dark'", () => {
    expect(parseStoredTheme("dark")).toBe("dark");
    expect(parseStoredTheme("light")).toBe("light");
    expect(parseStoredTheme(" dark ")).toBe("dark");
    expect(parseStoredTheme("sepia")).toBeNull();
    expect(parseStoredTheme(null)).toBeNull();
  });

  it("prioriza el tema guardado sobre la preferencia del sistema", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme("invalido", false)).toBe("light");
  });

  it("themeScript aplica 'theme' desde localStorage antes de hidratar", () => {
    const darkRoot = runInitScript({ storedTheme: "dark", prefersDark: false });
    expect(darkRoot.classes.has("dark")).toBe(true);
    expect(darkRoot.dataset.theme).toBe("dark");
    expect(darkRoot.style.colorScheme).toBe("dark");

    const lightRoot = runInitScript({ storedTheme: "light", prefersDark: true });
    expect(lightRoot.classes.has("dark")).toBe(false);
    expect(lightRoot.dataset.theme).toBe("light");
    expect(lightRoot.style.colorScheme).toBe("light");
  });

  it("themeScript cae a prefers-color-scheme cuando localStorage falla o no tiene clave válida", () => {
    const blockedStorage = runInitScript({ throwStorage: true, prefersDark: true });
    expect(blockedStorage.classes.has("dark")).toBe(true);
    expect(blockedStorage.dataset.theme).toBe("dark");

    const invalidStored = runInitScript({ storedTheme: "auto", prefersDark: true });
    expect(invalidStored.classes.has("dark")).toBe(true);
  });

  it("el modo admin también aplica la densidad guardada sin afectar el tema", () => {
    const adminRoot = runInitScript({
      storedTheme: " dark ",
      storedDensity: " compact ",
      includeAdminDensity: true,
    });
    expect(adminRoot.classes.has("dark")).toBe(true);
    expect(adminRoot.dataset.theme).toBe("dark");
    expect(adminRoot.style.colorScheme).toBe("dark");
    expect(adminRoot.dataset.density).toBe("compact");
  });
});
