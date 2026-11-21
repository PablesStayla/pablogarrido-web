import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/**/*.test.mjs"],
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: ["src/**"],
      exclude: ["src/**/*.test.ts", "src/components/**"],
      // Suelo de cobertura: por debajo, el job build falla. Solo puede subir.
      // 2026-11-07: ratchet 30/35/28/30 → 40/48/40/40 (medido unit-only:
      // 42.23/51.54/42.96/40.74; en CI, con las suites de integración, es mayor).
      thresholds: { statements: 40, branches: 48, functions: 40, lines: 40 },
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
