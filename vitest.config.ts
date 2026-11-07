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
      thresholds: { statements: 30, branches: 35, functions: 28, lines: 30 },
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
