import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("portada mínima: CTA principal a contacto y accesos a ambos casos", async ({ page }) => {
  await appReady(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: /Pablo/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Hablemos/ })).toHaveAttribute("href", "#contacto");
  await expect(page.getByRole("link", { name: /Descargar CV/ }).first()).toBeVisible();
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Caso industrial" })).toHaveAttribute(
    "href",
    "/casos/analitica-industrial",
  );
  await expect(footer.getByRole("link", { name: "Datos abiertos" })).toHaveAttribute(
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

test("responsive: portada y caso industrial no desbordan horizontalmente", async ({ page }) => {
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    for (const route of ["/", "/casos/analitica-industrial"]) {
      await appReady(page, route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${route} a ${width}px tiene desbordamiento horizontal`).toBeLessThanOrEqual(
        2,
      );
      const header = page.getByRole("banner");
      for (const control of [
        header.getByRole("link", { name: "EN — switch to English" }),
        header.getByRole("button", { name: "Buscar en el sitio (Ctrl+K)", exact: true }),
        header.getByRole("button", { name: "Cambiar entre tema claro y oscuro" }),
        header.getByRole("link", { name: "Carrito", exact: true }),
        ...(width < 1024 ? [header.getByRole("button", { name: "Abrir menú" })] : []),
      ]) {
        await expect(control).toBeInViewport();
        const bounds = await control.boundingBox();
        expect(bounds).not.toBeNull();
        if (bounds) {
          expect(bounds.x).toBeGreaterThanOrEqual(0);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
          expect(bounds.height).toBeGreaterThanOrEqual(44);
        }
      }
    }
  }
});
