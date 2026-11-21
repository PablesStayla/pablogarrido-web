import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("producto analítica industrial: metodología, demo interactiva y archivos públicos", async ({
  page,
}) => {
  await appReady(page, "/proyectos/analitica-procesos-industriales");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Analítica de procesos industriales",
    }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Explora los indicadores" })).toBeVisible();
  await expect(page.getByText(/100 % sintética/).first()).toBeVisible();

  await expect(page.getByRole("link", { name: /Datos de origen/ })).toHaveAttribute(
    "href",
    "/demos/analitica-industrial/datos_sinteticos.csv",
  );
  const response = await page.request.get("/demos/analitica-industrial/datos_sinteticos.csv");
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain("tonelaje_t_h");
  const script = await page.request.get("/demos/analitica-industrial/pipeline.py");
  expect(script.ok()).toBe(true);
  expect(await script.text()).toContain("sqlite3");
});

test("producto cartografía: mapa operable y capas descargables", async ({ page }) => {
  await appReady(page, "/proyectos/cartografia-minera-sig");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Cartografía minera de Chile (SIG)",
    }),
  ).toBeVisible();
  await expect(page.getByText("Natural Earth").first()).toBeVisible();
  await expect(page.getByText(/±10 km/).first()).toBeVisible();

  // El mapa es operable con teclado: filtrar por operador y seleccionar faena.
  const codelco = page.getByRole("button", { name: "Codelco", exact: true });
  await codelco.click();
  await expect(codelco).toHaveAttribute("aria-pressed", "true");
  const escondida = page.getByRole("button", { name: /El Teniente/ }).first();
  await expect(escondida).toBeVisible();
  await escondida.click();
  await expect(page.getByRole("heading", { name: "El Teniente (Sewell)" })).toBeVisible();

  await expect(page.getByRole("link", { name: /Faenas en CSV/ })).toHaveAttribute(
    "href",
    "/demos/cartografia-minera/yacimientos.csv",
  );
  const geojson = await page.request.get("/demos/cartografia-minera/yacimientos.geojson");
  expect(geojson.ok()).toBe(true);
  expect(await geojson.text()).toContain("Escondida");
  const csv = await page.request.get("/demos/cartografia-minera/yacimientos.csv");
  expect(csv.ok()).toBe(true);
  expect(await csv.text()).toContain("longitud_x");
  const guide = await page.request.get("/demos/cartografia-minera/README.md");
  expect(guide.ok()).toBe(true);
  expect(await guide.text()).toContain("QGIS");
});

test("redirecciones 301 de rutas legadas a nuevas fichas de proyectos", async ({ page }) => {
  await page.goto("/casos/analitica-industrial");
  await expect(page).toHaveURL(/\/proyectos\/analitica-procesos-industriales$/);

  await page.goto("/casos/cartografia-minera");
  await expect(page).toHaveURL(/\/proyectos\/cartografia-minera-sig$/);

  await page.goto("/indicadores-mineros");
  await expect(page).toHaveURL(/\/proyectos\/mineria-datos-abiertos$/);

  await page.goto("/laboratorio");
  await expect(page).toHaveURL(/\/proyectos$/);

  await page.goto("/mi-historia");
  await expect(page).toHaveURL(/\/#sobre-mi$/);
});
