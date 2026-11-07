import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: ["src/**"],
      exclude: ["src/**/*.test.ts", "src/components/**"],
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
