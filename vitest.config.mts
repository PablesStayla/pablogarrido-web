import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "scripts/**/*.test.mjs",
      "tests/unit/**/*.test.ts",
    ],
    coverage: {
      provider: "v8",
      // "json" (coverage-final.json) alimenta el candado diferencial de
      // scripts/check-new-coverage.mjs; "text" resume en consola.
      reporter: ["text", "json"],
      // apps/*: solo .ts (rutas API, proxy, instrumentación); las páginas .tsx se
      // validan con E2E y no deben exigir cobertura de líneas en cada cambio visual.
      include: ["src/**", "apps/*/src/**/*.ts", "scripts/**/*.mjs"],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "src/components/**",
        "apps/*/src/**/*.test.ts",
        "apps/*/src/**/*.d.ts",
        "scripts/**/*.test.mjs",
      ],
      // Suelo de cobertura de la capa compartida: por debajo, el job build
      // falla. Solo puede subir.
      // 2026-11-22: ratchet 40/48/40/40 → 58/60/58/58 tras cubrir las acciones
      // del panel, cron-auth, reindexado del asistente y rutas API restantes.
      // 2026-11-30: ratchet 58/60/58/58 → 73/68/72/74 tras los refactors de
      // complejidad (real local sin BD: 75/70/74/76; 2 puntos de margen).
      // El umbral se aplica al glob de src: scripts y apps no lo arrastran.
      thresholds: {
        "src/**": { statements: 73, branches: 68, functions: 72, lines: 74 },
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
