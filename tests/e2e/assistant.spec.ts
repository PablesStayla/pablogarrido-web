import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("asistente: responde con contenido real sin claves externas", async ({ page }) => {
  await appReady(page, "/");
  await page.getByRole("button", { name: "Abrir asistente" }).click();
  await page.getByRole("button", { name: "¿Cuál es la experiencia de Pablo?" }).click();
  await expect(page.getByText(/CODELCO/).first()).toBeVisible({ timeout: 15000 });
  // tras el primer turno los chips desaparecen; la segunda pregunta va por el input
  const dialog = page.getByRole("dialog", { name: "Asistente de Pablo" });
  const input = dialog.getByLabel(/Pregúntame sobre Pablo/i);
  await input.fill("Explícame la flotación");
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(/colector|hidrofobicidad/i).first()).toBeVisible({
    timeout: 20000,
  });
});

test("asistente: Escape cierra y devuelve el foco al botón", async ({ page }) => {
  await appReady(page, "/");
  const fab = page.getByRole("button", { name: "Abrir asistente" });
  await fab.click();
  await page.keyboard.press("Escape");
  await expect(fab).toBeFocused();
});
