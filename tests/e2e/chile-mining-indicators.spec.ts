import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("datos abiertos: presenta el caso, fuente y limitaciones", async ({ page }) => {
  await appReady(page, "/indicadores-mineros");
  await expect(
    page.getByRole("heading", { level: 1, name: "De una API pública a un análisis verificable." }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Índice del caso" })).toBeVisible();
  await expect(page.getByText(/World Development Indicators/)).toBeVisible();
  await expect(page.getByText(/no equivale a.*producción minera/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Ver el indicador original/ })).toBeVisible();
});
