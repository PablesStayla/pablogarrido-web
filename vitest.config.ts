import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/**/*.test.mjs"],
    coverage: {
      provider: "v8",
      // "json" (coverage-final.json) alimenta el candado diferencial de
      // scripts/check-new-coverage.mjs; "text" resume en consola.
      reporter: ["text", "json"],
      include: ["src/**", "scripts/**/*.mjs"],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "src/components/**",
        "scripts/**/*.test.mjs",
      ],
      // Suelo de cobertura de la capa compartida: por debajo, el job build
      // falla. Solo puede subir.
      // 2026-11-07: ratchet 30/35/28/30 → 40/48/40/40 (medido unit-only:
      // 42.23/51.54/42.96/40.74; en CI, con las suites de integración, es mayor).
      // El umbral se aplica al glob de src: scripts y apps no lo arrastran.
      thresholds: {
        "src/**": { statements: 40, branches: 48, functions: 40, lines: 40 },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // El runtime de Next no existe en Node: next/cache pasa por un mock
      // passthrough (ver tests/mocks/next-cache.ts).
      "next/cache": path.resolve(import.meta.dirname, "tests/mocks/next-cache.ts"),
    },
  },
});
