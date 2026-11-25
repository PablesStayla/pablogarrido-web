import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas E2E con Playwright.
 *
 * El servidor de pruebas corre en el puerto 3100 con una base de datos
 * PostgreSQL local (pegm_e2e) aislada, restaurada antes de iniciar ambas apps.
 *
 * Nota para entornos sin acceso al CDN de Playwright (p. ej. sandboxes):
 * definir PLAYWRIGHT_CHROMIUM_EXECUTABLE con la ruta de un Chromium
 * compatible (misma versión que `npx playwright install chromium`).
 */

const PORT = 3100;
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

// Los tests que preparan datos (p. ej. revocacion.spec.ts) leen la misma base
// local que levanta scripts/start-e2e.mjs; CI la define explícitamente.
process.env.TEST_DATABASE_URL ??= "postgresql://postgres:postgres@127.0.0.1:5432/pegm_e2e";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // 2 workers: en dev, ráfagas mayores compilan rutas a mitad de test y vuelven
  // inestables las navegaciones RSC del panel
  workers: 2,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 30_000,
  expect: { timeout: 10_000 },

  use: {
    ...(process.platform === "win32" && !executablePath ? { channel: "msedge" } : {}),
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    ...(executablePath
      ? {
          launchOptions: {
            executablePath,
            args: ["--no-sandbox", "--disable-dev-shm-usage"],
          },
        }
      : {}),
  },

  // Los tests históricos se ejecutan contra su aplicación correspondiente.
  // Las pruebas cruzadas (contenido publicado y mensajes) navegan entre los dos orígenes.
  projects: [
    {
      name: "web",
      testIgnore: [
        "**/auth.spec.ts",
        "**/panel.spec.ts",
        "**/panel-cursos.spec.ts",
        "**/revocacion.spec.ts",
      ],
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3100" },
    },
    {
      name: "admin",
      testMatch: [
        "**/auth.spec.ts",
        "**/panel.spec.ts",
        "**/panel-cursos.spec.ts",
        "**/revocacion.spec.ts",
      ],
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3101" },
    },
  ],

  globalSetup: "./tests/e2e/global-setup.ts",

  webServer: {
    // reinicia únicamente la base PostgreSQL local de pruebas (pegm_e2e)
    command: "node scripts/start-e2e.mjs",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // ver los errores del servidor en la salida de la suite (diagnóstico)
    stdout: "pipe",
    stderr: "pipe",
    timeout: 120_000,
  },
});
