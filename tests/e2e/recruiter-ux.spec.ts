import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("portada: muestra evidencia verificable y enlaces a ambos casos", async ({ page }) => {
  await appReady(page, "/");
  await expect(page.getByRole("heading", { name: /Menos promesas.*Más evidencia/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Observatorio de procesos industriales" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Minería chilena en datos abiertos" })).toBeVisible();
  await expect(page.getByText(/datos sintéticos y el caso 02 usa datos públicos/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Examinar los datos abiertos/ })).toHaveAttribute(
    "href",
    "/indicadores-mineros",
  );
});

test("móvil: el menú es navegable y se cierra tras seleccionar una ruta", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await appReady(page, "/");
  const toggle = page.getByRole("button", { name: "Abrir menú" });
  await expect(toggle).toBeVisible();
  await toggle.click();
  const menu = page.getByRole("navigation", { name: "Navegación principal móvil" });
  await expect(menu).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar menú" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await menu.getByRole("link", { name: "Datos abiertos" }).click();
  await page.waitForURL("**/indicadores-mineros");
  await expect(menu).toBeHidden();
});
