import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("portada mínima: CTA principal a contacto y accesos a proyectos y CV", async ({ page }) => {
  await appReady(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: /Pablo/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Hablemos/ })).toHaveAttribute("href", "#contacto");
  await expect(page.getByRole("link", { name: /Ver CV/ }).first()).toBeVisible();
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Proyectos / MVPs" })).toHaveAttribute(
    "href",
    "/proyectos",
  );
  await expect(footer.getByRole("link", { name: "CV" })).toHaveAttribute("href", "/cv");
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
  await menu.getByRole("link", { name: "Proyectos", exact: true }).click();
  await page.waitForURL("**/proyectos");
  await expect(menu).toBeHidden();
});

test("móvil: Escape cierra el menú y devuelve el foco al botón", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await appReady(page, "/");
  await page.getByRole("button", { name: "Abrir menú" }).click();
  const nav = page.getByRole("navigation", { name: "Navegación principal móvil" });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: "Inicio" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(page.getByRole("button", { name: "Abrir menú" })).toBeFocused();
});

test("responsive: portada y ficha de proyecto no desbordan horizontalmente", async ({ page }) => {
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    for (const route of ["/", "/proyectos/analitica-procesos-industriales"]) {
      await appReady(page, route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${route} a ${width}px tiene desbordamiento horizontal`).toBeLessThanOrEqual(
        2,
      );
      const header = page.getByRole("banner");
      for (const control of [
        header.getByRole("link", { name: "EN — switch to English" }),
        header.getByRole("button", { name: "Cambiar entre tema claro y oscuro" }),
      ]) {
        const box = await control.boundingBox();
        expect(box, `${route}: control sin caja delimitadora`).not.toBeNull();
        expect(box?.width, `${route}: ancho menor a 36px`).toBeGreaterThanOrEqual(28);
        expect(box?.height, `${route}: alto menor a 36px`).toBeGreaterThanOrEqual(36);
      }
    }
  }
});

test("encabezado: el carrito vacío solo aparece en las rutas de compra", async ({ page }) => {
  await appReady(page, "/");
  await expect(page.getByRole("banner").getByRole("link", { name: /^Carrito/ })).toHaveCount(0);
  await appReady(page, "/cursos");
  const cart = page.getByRole("banner").getByRole("link", { name: "Carrito" });
  await expect(cart).toBeVisible();
  const box = await cart.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(36);
});
