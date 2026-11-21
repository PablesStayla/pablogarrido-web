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
    await expect(page.getByRole("heading", { name: "Balance de masa — plantilla" })).toBeVisible();
    await expect(page.getByText("$9.990")).toBeVisible();

    // sólo los productos publicados se renderizan; el borrador queda fuera del catálogo público
    await expect(page.locator("article")).toHaveCount(2);
    await expect(page.getByText("Curso en borrador")).not.toBeVisible();
  });

  test("abrir la ficha del curso renderiza título, precio, resumen y compra", async ({ page }) => {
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

    const add = page.getByRole("button", { name: "Añadir al carrito" });
    await expect(add).toBeEnabled();
    await add.click();

    await expect(page.getByRole("link", { name: /En el carrito/ })).toBeVisible();
    await page.getByRole("link", { name: "Carrito, 1 producto" }).click();

    await expect(page).toHaveURL(/\/carrito$/);
    await expect(page.getByRole("heading", { level: 1, name: /Carrito/ })).toBeVisible();
    await expect(page.getByText("Fundamentos de flotación")).toBeVisible();
    await expect(page.getByRole("button", { name: /Pagar \$49\.990/ })).toBeVisible();
  });

  test("el checkout avisa cuando Mercado Pago no está configurado", async ({ page }) => {
    await appReady(page, "/cursos/fundamentos-de-flotacion");
    await page.getByRole("button", { name: "Añadir al carrito" }).click();
    await page.getByRole("link", { name: "Carrito, 1 producto" }).click();

    await page.getByLabel("Nombre completo").fill("Ana Prueba");
    await page.getByLabel("Correo electrónico").fill("ana@example.com");
    await page.getByRole("button", { name: /Pagar/ }).click();

    await expect(
      page.getByRole("region", { name: "Datos de compra" }).getByRole("alert"),
    ).toContainText("aún no está configurado");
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

  test("la página de gracias sin compra válida no expone datos", async ({ page }) => {
    await appReady(page, "/cursos/gracias");

    await expect(
      page.getByRole("heading", { level: 1, name: /Compra no encontrada/ }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver cursos y plantillas" })).toBeVisible();
  });

  test("el sitemap y el robots.txt exponen las rutas públicas del catálogo", async ({ page }) => {
    await appReady(page, "/sitemap.xml");
    await expect(page.getByText(/\/cursos$/)).toBeVisible();
    await expect(page.getByText(/\/cursos\/fundamentos-de-flotacion$/)).toBeVisible();

    await appReady(page, "/robots.txt");
    await expect(page.getByText(/Sitemap/)).toBeVisible();
  });
});
