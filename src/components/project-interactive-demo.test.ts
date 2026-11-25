import { describe, expect, it } from "vitest";
import { simTabFromHash } from "./project-interactive-demo";

describe("simTabFromHash", () => {
  it.each([
    ["#flotacion", "flotacion"],
    ["#balance", "balance"],
    ["#pourbaix", "pourbaix"],
    ["#planta", "planta"],
    ["balance", "balance"],
    ["#Pourbaix", "pourbaix"],
    ["#%62alance", "balance"],
  ])("abre la pestaña pedida por el hash %s", (hash, tab) => {
    expect(simTabFromHash(hash)).toBe(tab);
  });

  it.each(["", "#", "#demo", "#otra-cosa", "#%E0%A4%A"])("ignora el hash %s", (hash) => {
    expect(simTabFromHash(hash)).toBeNull();
  });
});
