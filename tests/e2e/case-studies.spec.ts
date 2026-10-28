import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("caso industrial: navegación, metodología, demo y archivos públicos", async ({ page }) => {
  await appReady(page, "/casos/analitica-industrial");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "De datos operacionales a decisiones de ingeniería.",
    }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Índice del caso" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Explora los indicadores" })).toBeVisible();
  await expect(page.getByText(/100 % sintética/).first()).toBeVisible();

  await expect(page.getByRole("link", { name: /Datos de origen/ })).toHaveAttribute(
    "href",
    "/demos/analitica-industrial/datos_sinteticos.csv",
  );
  const response = await page.request.get("/demos/analitica-industrial/datos_sinteticos.csv");
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain("tonelaje_t_h");
  const script = await page.request.get("/demos/analitica-industrial/pipeline.py");
  expect(script.ok()).toBe(true);
  expect(await script.text()).toContain("sqlite3");
});

test("caso industrial en móvil: mantiene acceso al índice y a la demostración", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await appReady(page, "/casos/analitica-industrial");
  const index = page.getByRole("navigation", { name: "Índice del caso" });
  await expect(index.getByRole("link", { name: /Demo interactiva/ })).toBeVisible();
  await index.getByRole("link", { name: /Demo interactiva/ }).click();
  await expect(page).toHaveURL(/#demostracion$/);
  await expect(page.getByRole("heading", { name: "Explora los indicadores" })).toBeVisible();
});
