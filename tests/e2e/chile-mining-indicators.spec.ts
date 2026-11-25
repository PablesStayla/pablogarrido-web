import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("datos abiertos: presenta el caso, fuente y limitaciones", async ({ page }) => {
  await appReady(page, "/proyectos/mineria-datos-abiertos");
  await expect(
    page.getByRole("heading", { level: 1, name: /Minería y datos abiertos/ }),
  ).toBeVisible();
  // fuente oficial atribuida
  await expect(page.getByText(/World Development Indicators/).first()).toBeVisible();
  // limitación explícita: la serie no mide producción física
  await expect(page.getByText(/No refleja toneladas producidas/)).toBeVisible();
  // trazabilidad: tabla accesible con las últimas observaciones
  await expect(
    page.getByRole("table", { name: "Participación de menas y metales por año" }),
  ).toBeVisible();
});
