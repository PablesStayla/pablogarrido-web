import { expect, test } from "@playwright/test";
import { appReady, login, submitBypassingNativeValidation } from "./helpers";

test.describe("Panel: cursos y plantillas", () => {
  const suffix = Date.now();
  const cursoTitulo = `Curso E2E ${suffix}`;
  const cursoSlug = `curso-e2e-${suffix}`;
  const leccionTitulo = `Lección E2E ${suffix}`;
  const leccionSlug = `leccion-e2e-${suffix}`;
  const plantillaTitulo = `Plantilla E2E ${suffix}`;
  const plantillaSlug = `plantilla-e2e-${suffix}`;

  test("el sidebar muestra Cursos y Plantillas y navega entre ambas", async ({ page }) => {
    await login(page);

    await appReady(page, "/admin/cursos");
    await expect(page.getByRole("link", { name: "Cursos" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Plantillas" })).toBeVisible();

    await page.getByRole("link", { name: "Plantillas" }).click();
    await expect(page).toHaveURL(/\/admin\/plantillas$/);

    await page.getByRole("link", { name: "Cursos" }).click();
    await expect(page).toHaveURL(/\/admin\/cursos$/);
  });

  test("el listado de cursos muestra el curso semilla", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/cursos");
    await expect(page.getByRole("heading", { name: "Fundamentos de flotación" })).toBeVisible();
  });

  test("crear un curso de prueba → ?saved=1 y aparece en el listado", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/cursos");

    await page.getByText("+ Añadir nuevo curso").click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Crear curso" }) });
    await form.locator('input[name="title"]').fill(cursoTitulo);
    await form.locator('input[name="slug"]').fill(cursoSlug);
    await form
      .locator('textarea[name="summary"]')
      .fill("Resumen del curso creado por la prueba E2E.");
    await form.locator('textarea[name="landingMd"]').fill("# Ficha de venta del curso de prueba.");
    await form.locator('input[name="priceClp"]').fill("15000");
    await form.locator('input[name="sortOrder"]').fill("5");
    await submitBypassingNativeValidation(form);
    await page.waitForURL("**/admin/cursos?saved=1");

    await expect(page.getByRole("heading", { name: cursoTitulo })).toBeVisible();
  });

  test("abrir el curso semilla → crear una lección → aparece en su listado", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/cursos");

    const curso = page.locator("article", {
      has: page.getByRole("heading", { name: "Fundamentos de flotación" }),
    });
    await curso.getByRole("link", { name: "Lecciones →" }).click();

    await page.getByText("+ Añadir lección").click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Crear lección" }) });
    await form.locator('input[name="title"]').fill(leccionTitulo);
    await form.locator('input[name="slug"]').fill(leccionSlug);
    await form.locator('textarea[name="contentMd"]').fill("# Contenido de la lección de prueba.");
    await form.locator('input[name="sortOrder"]').fill("1");
    await submitBypassingNativeValidation(form);
    await page.waitForURL(/\/admin\/cursos\/\d+\?saved=1/);

    await expect(page.getByRole("heading", { name: leccionTitulo })).toBeVisible();
  });

  test("el listado de plantillas muestra la plantilla semilla", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/plantillas");
    await expect(page.getByRole("heading", { name: "Balance de masa — plantilla" })).toBeVisible();
  });

  test("crear una plantilla y enviarla a papelera con confirmación → ?trashed=1 y fila ausente", async ({
    page,
  }) => {
    await login(page);
    await appReady(page, "/admin/plantillas");

    await page.getByText("+ Añadir nueva plantilla").click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Crear plantilla" }) });
    await form.locator('input[name="title"]').fill(plantillaTitulo);
    await form.locator('input[name="slug"]').fill(plantillaSlug);
    await form
      .locator('textarea[name="descriptionMd"]')
      .fill("Descripción de la plantilla de prueba.");
    await form.locator('input[name="priceClp"]').fill("9000");
    await form.locator('input[name="fileName"]').fill(`${plantillaSlug}.xlsx`);
    await form.locator('input[name="sortOrder"]').fill("3");
    await submitBypassingNativeValidation(form);
    await page.waitForURL("**/admin/plantillas?saved=1");
    await expect(page.getByRole("heading", { name: plantillaTitulo })).toBeVisible();

    page.on("dialog", (dialog) => dialog.accept());
    await page
      .locator("article", {
        has: page.getByRole("heading", { name: plantillaTitulo }),
      })
      .getByRole("button", { name: "Eliminar" })
      .click();
    await page.waitForURL("**/admin/plantillas?trashed=1");
    await expect(page.getByRole("heading", { name: plantillaTitulo })).toHaveCount(0);

    await appReady(page, "/admin/papelera");
    await expect(page.getByRole("heading", { name: plantillaTitulo })).toBeVisible();
  });
});
