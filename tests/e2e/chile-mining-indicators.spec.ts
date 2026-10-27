import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("datos abiertos: atribución visible y explicación de límites", async ({ page }) => {
  await appReady(page, "/indicadores-mineros");
  await expect(
    page.getByRole("heading", { level: 1, name: "Minería y datos abiertos." }),
  ).toBeVisible();
  await expect(page.getByText(/World Development Indicators/)).toBeVisible();
  await expect(page.getByText(/no solamente cobre/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Consultar indicador oficial/ })).toBeVisible();
});
