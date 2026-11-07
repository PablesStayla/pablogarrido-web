import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test.describe("Catálogo público de cursos", () => {
  test("el listado /cursos muestra el curso publicado y su precio, y oculta el borrador", async ({
    page,
  }) => {
    await appReady(page, "/cursos");

    await expect(page.getByRole("heading", { level: 1, name: /Cursos/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fundamentos de flotación" })).toBeVisible();
    await expect(page.getByText("$49.990")).toBeVisible();

    // sólo el curso publicado se renderiza; el borrador queda fuera del catálogo público
    await expect(page.locator("article")).toHaveCount(1);
    await expect(page.getByText("Curso en borrador")).not.toBeVisible();
  });

  test("abrir la ficha del curso renderiza título, precio, resumen y compra deshabilitada", async ({
    page,
  }) => {
    await appReady(page, "/cursos");
    await page
      .getByRole("link", { name: /Ver ficha/ })
      .first()
      .click();

    await expect(page).toHaveURL(/\/cursos\/fundamentos-de-flotacion$/);
    await expect(page.getByRole("heading", { name: "Fundamentos de flotación" })).toBeVisible();
    await expect(page.getByText("$49.990")).toBeVisible();
    await expect(
      page.getByText(
        "Curso introductorio a la flotación por espumas: química de superficies, reactivos y variables de operación para leer resultados de laboratorio y de planta.",
      ),
    ).toBeVisible();

    const comprar = page.getByRole("button", { name: "Comprar curso" });
    await expect(comprar).toBeDisabled();
    await expect(page.getByText("Venta disponible próximamente — pago en Fase 3")).toBeVisible();
  });

  test("la ficha renderiza el Markdown: títulos y negritas, sin sintaxis a la vista", async ({
    page,
  }) => {
    await appReady(page, "/cursos/fundamentos-de-flotacion");

    // el "# Fundamentos de flotación" del Markdown repite el <h1>: no se duplica
    await expect(page.getByRole("heading", { name: "Fundamentos de flotación" })).toHaveCount(1);
    const ficha = page.locator(".course-prose");
    await expect(ficha.locator("strong", { hasText: "química de superficies" })).toBeVisible();
    await expect(ficha).not.toContainText("**");
    await expect(ficha).not.toContainText("# ");
  });

  test("la imagen og:image de la ficha existe y es un PNG", async ({ page, request }) => {
    await appReady(page, "/cursos/fundamentos-de-flotacion");

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(ogImage).toContain("/cursos/fundamentos-de-flotacion/opengraph-image");
    // og:image es absoluta contra NEXT_PUBLIC_SITE_URL: pedir solo la ruta al servidor de prueba
    const { pathname, search } = new URL(ogImage ?? "");
    const response = await request.get(pathname + search);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  });

  test("un slug que no existe devuelve la página 404 de Next.js", async ({ page }) => {
    await appReady(page, "/cursos/slug-inexistente");

    await expect(page).toHaveURL(/\/cursos\/slug-inexistente/);
    await expect(page.getByRole("heading", { name: /404/ })).toBeVisible();
  });

  test("el sitemap y el robots.txt exponen las rutas públicas del catálogo", async ({ page }) => {
    await appReady(page, "/sitemap.xml");
    await expect(page.getByText(/\/cursos$/)).toBeVisible();
    await expect(page.getByText(/\/cursos\/fundamentos-de-flotacion$/)).toBeVisible();

    await appReady(page, "/robots.txt");
    await expect(page.getByText(/Sitemap/)).toBeVisible();
  });
});
