import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test.describe("Sitio público", () => {
  test("la portada muestra identidad, secciones y contacto", async ({ page }) => {
    await appReady(page, "/");
    // el h1 es "Pablo" + punto en acento: usar regex para el nombre accesible
    await expect(page.getByRole("heading", { level: 1, name: /Pablo/ })).toBeVisible();
    await expect(page.getByText(/Ingeniero Civil Metalúrgico/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /Trabajo seleccionado/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Hablemos/ })).toBeVisible();
  });

  test("el CV muestra experiencia y formación", async ({ page }) => {
    await appReady(page, "/cv");
    await expect(page.getByRole("heading", { level: 1, name: /Pablo Garrido/ })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Experiencia Profesional e Investigación" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Formación Académica" })).toBeVisible();
  });

  test("el portafolio lista los proyectos sembrados", async ({ page }) => {
    await appReady(page, "/proyectos");
    await expect(page.getByRole("heading", { level: 1, name: "Proyectos / MVPs." })).toBeVisible();
    await expect(page.getByText("Mojabilidad e infiltración en minerales oxidados")).toBeVisible();
  });

  test("el producto de simuladores metalúrgicos renderiza las herramientas", async ({ page }) => {
    await appReady(page, "/proyectos/simulacion-metalurgica-flotacion-pourbaix");
    // los cuatro simuladores viven en pestañas accesibles de una misma suite
    const tabs = page.getByRole("tablist", { name: "Simuladores metalúrgicos interactivos" });
    for (const name of [
      "01 · Cinética de flotación",
      "02 · Balance de masa",
      "03 · Eh-pH de Pourbaix",
      "04 · Planta en vivo",
    ]) {
      await expect(tabs.getByRole("tab", { name })).toBeVisible();
    }
    await expect(tabs.getByRole("tab", { name: "01 · Cinética de flotación" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("tabpanel")).toBeVisible();
  });

  test("el modo oscuro conmuta y persiste", async ({ page }) => {
    await appReady(page, "/");
    const esDark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));

    // el tema inicial depende de prefers-color-scheme: probar el CAMBIO, no un valor fijo
    const inicialOscuro = await esDark();
    const esperado = inicialOscuro ? "light" : "dark";

    await page.getByRole("button", { name: "Cambiar entre tema claro y oscuro" }).click();
    await expect.poll(esDark).toBe(esperado === "dark");
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(esperado);

    // persiste tras recargar (script inline en <head> lo restaura)
    await page.reload();
    await expect.poll(esDark).toBe(esperado === "dark");
  });

  test("la paleta de comandos (Ctrl+K) busca y navega", async ({ page }) => {
    await appReady(page, "/");
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog", { name: "Buscador del sitio" })).toBeVisible();
    await page.keyboard.type("cv");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/cv");
  });

  test("la paleta: tras bajar con flechas, una búsqueda nueva parte del primer resultado", async ({
    page,
  }) => {
    await appReady(page, "/");
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog", { name: "Buscador del sitio" })).toBeVisible();
    // índice activo más allá de lo que dejará el filtro (un solo resultado)
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
    await page.keyboard.type("cv");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/cv");
  });

  test("cada página interna comparte su propio og:url y og:title", async ({ page }) => {
    for (const [path, title] of [
      ["/cv", "CV Profesional"],
      ["/proyectos", "Proyectos y Simuladores"],
      ["/cursos", "Cursos y Plantillas"],
    ]) {
      await page.goto(path);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
        "content",
        new RegExp(`${path}$`),
      );
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
        "content",
        new RegExp(`^${title} — `),
      );
    }
  });
});

test.describe("Laboratorio interactivo", () => {
  test("flotación: mover el slider de R∞ actualiza el gráfico y las lecturas", async ({ page }) => {
    await appReady(page, "/proyectos/simulacion-metalurgica-flotacion-pourbaix#flotacion");
    await page
      .locator('input[type="range"]')
      .first()
      .evaluate((el: HTMLInputElement) => {
        // setter nativo para bypasear el value-tracker de React
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        )?.set;
        setter?.call(el, "70");
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
    // etiqueta de la asíntota en el SVG y lectura junto al control
    await expect(page.getByText("R∞ = 70 %")).toBeVisible();
    await expect(page.getByText("70 %", { exact: true })).toBeVisible();
  });

  test("balance de masa: rechaza leyes incoherentes y calcula con leyes válidas", async ({
    page,
  }) => {
    await appReady(page, "/proyectos/simulacion-metalurgica-flotacion-pourbaix#balance");
    // los únicos input[type=number] de la página son f, c, t (en ese orden)
    const leyConcentrado = page.locator('input[type="number"] >> nth=1');

    // caso inválido: concentrado (0,5) más pobre que la alimentación (0,8)
    await leyConcentrado.fill("0.5");
    await expect(page.getByText(/c > f > t/)).toBeVisible();

    // caso válido: recupera el escenario por defecto (R = 85,4 %, pull = 2,4 %)
    await leyConcentrado.fill("28");
    await expect(page.getByText("85.4 %", { exact: true })).toBeVisible();
    await expect(page.getByText("2.4 %", { exact: true })).toBeVisible();
  });

  test("pourbaix: región dominante y líneas de estabilidad del agua", async ({ page }) => {
    await appReady(page, "/proyectos/simulacion-metalurgica-flotacion-pourbaix#pourbaix");
    const svg = page.getByRole("img", { name: "Diagrama Eh-pH del sistema cobre-agua" });
    await expect(svg).toBeVisible();
    // cuatro regiones: Cu, Cu²⁺, Cu₂O y CuO
    await expect(svg.locator("polygon")).toHaveCount(4);
    await expect(svg.getByText("Cu₂O")).toBeVisible();
    await expect(svg.getByText("O₂/H₂O")).toBeVisible();
    await expect(svg.getByText("H₂O/H₂")).toBeVisible();
  });

  test("planta en vivo: pausa y reanuda la transmisión", async ({ page }) => {
    await appReady(page, "/proyectos/simulacion-metalurgica-flotacion-pourbaix#planta");
    await expect(page.getByText("Transmitiendo")).toBeVisible();
    await page.getByRole("button", { name: "Pausar" }).click();
    await expect(page.getByText("En pausa")).toBeVisible();
    await page.getByRole("button", { name: "Reanudar" }).click();
    await expect(page.getByText("Transmitiendo")).toBeVisible();
  });
});
