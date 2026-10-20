import { expect, test } from "@playwright/test";
import { appReady, login } from "./helpers";

test.describe("Panel: Drag & Drop (reordenar)", () => {
  const suffix = Date.now();

  test("reordenar proyectos por arrastrar", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/proyectos");

    // Sembrar 3 proyectos si no hay suficientes
    const count = await page.locator("article").count();
    if (count < 3) {
      await page.getByText("+ Añadir nuevo proyecto").click();
      const form = page.locator("form").filter({
        has: page.getByRole("button", { name: "Crear proyecto" }),
      });
      await form.locator('input[name="title"]').fill(`Proyecto A ${suffix}`);
      await form.locator('input[name="category"]').fill("Cat A");
      await form.locator('input[name="year"]').fill("2026");
      await form.getByRole("button", { name: "Crear proyecto" }).click();
      await page.waitForURL("**/admin/proyectos?saved=1");
    }

    await appReady(page, "/admin/proyectos");

    const firstCard = page.locator("article").first();
    const lastCard = page.locator("article").last();

    // Arrastrar el último proyecto al principio
    await lastCard.dragTo(firstCard);

    await page.waitForTimeout(1000);

    // Verificar que se reordenó (el último ahora es el primero)
    await expect(page.locator("article").first()).toContainText(
      (await lastCard.locator("h2").textContent()) ?? "",
    );
  });

  test("reordenar experiencia por arrastrar", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/experiencia");

    const firstCard = page.locator("article").first();
    const lastCard = page.locator("article").last();

    if ((await lastCard.count()) > 0 && (await firstCard.count()) > 0) {
      await lastCard.dragTo(firstCard);
      await page.waitForTimeout(1000);
    }
  });

  test("reordenar habilidades por arrastrar", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/habilidades");

    const firstItem = page.locator("li").first();
    const lastItem = page.locator("li").last();

    if ((await lastItem.count()) > 0 && (await firstItem.count()) > 0) {
      await lastItem.dragTo(firstItem);
      await page.waitForTimeout(1000);
    }
  });
});

test.describe("Panel: Selección masiva y eliminación en lote", () => {
  const suffix = Date.now();

  test("seleccionar múltiples proyectos y eliminarlos en lote", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/proyectos");

    // Crear 3 proyectos para eliminar
    for (let i = 0; i < 3; i++) {
      await page.getByText("+ Añadir nuevo proyecto").click();
      const form = page.locator("form").filter({
        has: page.getByRole("button", { name: "Crear proyecto" }),
      });
      await form.locator('input[name="title"]').fill(`Lote ${suffix} ${i}`);
      await form.locator('input[name="category"]').fill("Lote");
      await form.locator('input[name="year"]').fill("2026");
      await form.getByRole("button", { name: "Crear proyecto" }).click();
      await page.waitForURL("**/admin/proyectos?saved=1");
    }

    await appReady(page, "/admin/proyectos");

    // Seleccionar los 3 proyectos creados
    const checkboxes = page.locator('input[type="checkbox"]');
    await checkboxes.first().check();
    await checkboxes.nth(1).check();
    await checkboxes.nth(2).check();

    // Verificar que aparece la barra de acciones masivas
    await expect(page.getByText("3 seleccionados")).toBeVisible();

    // Eliminar seleccionados
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Eliminar seleccionados" }).click();
    await page.waitForURL("**/admin/proyectos?deleted=1");

    // Verificar que ya no están
    await expect(page.getByText(`Lote ${suffix} 0`)).toHaveCount(0);
    await expect(page.getByText(`Lote ${suffix} 1`)).toHaveCount(0);
    await expect(page.getByText(`Lote ${suffix} 2`)).toHaveCount(0);
  });
});

test.describe("Panel: Exportar CSV", () => {
  test("exportar proyectos a CSV", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/proyectos");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Exportar CSV" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toContain("proyectos");
    expect(download.suggestedFilename()).toMatch(/.csv$/);
  });

  test("exportar auditoría a CSV", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/auditoria");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Exportar CSV" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toContain("auditoria");
    expect(download.suggestedFilename()).toMatch(/.csv$/);
  });

  test("exportar mensajes a CSV", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/mensajes");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Exportar CSV" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toContain("mensajes");
    expect(download.suggestedFilename()).toMatch(/.csv$/);
  });
});

test.describe("Panel: Búsqueda global", () => {
  test("buscar proyecto desde el shell del admin", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/proyectos");

    const sembrado = "Mojabilidad e infiltración en minerales oxidados";

    // Abrir el campo de búsqueda en el sidebar
    const searchInput = page.locator('input[placeholder*="Buscar en el panel"]');
    await searchInput.fill(sembrado.split(" ")[0]);

    // Verificar que aparece el resultado en el dropdown
    await page.waitForTimeout(500);
    await expect(page.locator("text=Proyecto").first()).toBeVisible();
  });
});

test.describe("Panel: Detalle de mensaje", () => {
  test("ver detalle de un mensaje y marcar como leído", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/mensajes");

    const messageCount = await page.locator("article").count();
    if (messageCount === 0) {
      test.skip(true, "No hay mensajes para probar el detalle");
      return;
    }

    // Hacer clic en el nombre del primer mensaje
    await page.locator("article").first().getByRole("link").click();

    // Debería ir a la página de detalle
    await expect(page).toHaveURL(/\/admin\/mensajes\/\d+/);

    // Ver botón de marcar como leído/no leído
    await expect(page.getByRole("button", { name: /Marcar como/ })).toBeVisible();

    // Marcar como leído
    await page
      .getByRole("button", { name: /Marcar como/ })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Volver al listado
    await page.getByText("← Mensajes").click();
    await expect(page).toHaveURL("/admin/mensajes");
  });
});

test.describe("Panel: Edición inline", () => {
  const suffix = Date.now();

  test("editar un proyecto inline", async ({ page }) => {
    await login(page);
    await appReady(page, "/admin/proyectos");

    const count = await page.locator("article").count();
    if (count === 0) {
      test.skip(true, "No hay proyectos para editar");
      return;
    }

    // Hacer clic en el título para editar
    const firstTitle = page.locator("article").first().locator("h2");
    const titleText = await firstTitle.textContent();
    await firstTitle.click();

    // Debería aparecer el formulario de edición
    await expect(page.locator('input[name="title"]')).toBeVisible();

    // Cambiar el título
    await page.locator('input[name="title"]').fill(`${titleText} Editado`);
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await page.waitForURL("**/admin/proyectos?saved=1");

    // Verificar que se guardó
    await expect(page.getByText(`${titleText} Editado`)).toBeVisible();
  });
});
