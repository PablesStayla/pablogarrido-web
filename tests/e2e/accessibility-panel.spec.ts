import { expect, type Page, test } from "@playwright/test";
import { appReady } from "./helpers";

/** Ancho real del documento: si supera el viewport, hay desplazamiento horizontal. */
const anchoDocumento = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

test("escritorio: el botón Aa aplica y recuerda el tamaño de texto y el movimiento", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await appReady(page, "/");
  const boton = page.getByRole("button", { name: "Opciones de accesibilidad" });
  await boton.click();
  await expect(boton).toHaveAttribute("aria-expanded", "true");

  await page.getByRole("button", { name: "Muy grande" }).click();
  await page.getByRole("checkbox", { name: "Reducir movimiento" }).check();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-text-size", "xlarge");
  await expect(html).toHaveAttribute("data-motion", "reduce");

  await page.keyboard.press("Escape");
  await expect(boton).toHaveAttribute("aria-expanded", "false");
  await expect(boton).toBeFocused();

  // El script de <head> reaplica las preferencias antes de hidratar.
  await page.reload();
  await expect(html).toHaveAttribute("data-text-size", "xlarge");
  await expect(html).toHaveAttribute("data-motion", "reduce");
  expect(await anchoDocumento(page)).toBeLessThanOrEqual(1280);
});

test("móvil 320 px: con texto muy grande el encabezado no desborda y las opciones están en el menú", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => window.localStorage.setItem("pegm-text-size", "xlarge"));
  await appReady(page, "/");

  await expect(page.locator("html")).toHaveAttribute("data-text-size", "xlarge");
  expect(await anchoDocumento(page)).toBeLessThanOrEqual(320);
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Opciones de accesibilidad" })).toBeHidden();

  await page.getByRole("button", { name: "Abrir menú" }).click();
  const menu = page.getByRole("navigation", { name: "Navegación principal móvil" });
  const opciones = menu.getByRole("group", { name: "Opciones de accesibilidad" });
  await expect(opciones).toBeVisible();
  await expect(opciones.getByRole("button", { name: "Muy grande" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await opciones.getByRole("button", { name: "Normal" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "normal");
  expect(await anchoDocumento(page)).toBeLessThanOrEqual(320);
});
