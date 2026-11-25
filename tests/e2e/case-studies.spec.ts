import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("producto analítica industrial: metodología y demo interactiva", async ({ page }) => {
  await appReady(page, "/proyectos/analitica-procesos-industriales");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Analítica de procesos industriales",
    }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Observatorio de procesos" })).toBeVisible();
  await expect(page.getByText(/100 % sintétic/i).first()).toBeVisible();

  // la demo es operable: filtrar por turno cambia el estado del control
  const turnoA = page.getByRole("button", { name: "A", exact: true });
  await turnoA.click();
  await expect(turnoA).toHaveAttribute("aria-pressed", "true");
});

test("producto cartografía: mapa operable con teclado", async ({ page }) => {
  await appReady(page, "/proyectos/cartografia-minera-sig");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Cartografía minera de Chile con SIG",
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
