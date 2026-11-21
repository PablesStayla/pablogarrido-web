import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("datos abiertos: presenta el caso, fuente y limitaciones", async ({ page }) => {
  await appReady(page, "/proyectos/mineria-datos-abiertos");
  await expect(
    page.getByRole("heading", { level: 1, name: /Minería y datos abiertos/ }),
  ).toBeVisible();
  await expect(page.getByText(/World Development Indicators/)).toBeVisible();
  await expect(page.getByText(/no equivale a.*producción minera/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Ver el indicador original/ })).toBeVisible();
});
