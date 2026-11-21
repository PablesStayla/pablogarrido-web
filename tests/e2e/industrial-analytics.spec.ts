import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

test("caso de analítica: datos sintéticos, filtros y métricas", async ({ page }) => {
  await appReady(page, "/proyectos/analitica-procesos-industriales");
  await expect(page.getByRole("heading", { name: "Observatorio de procesos" })).toBeVisible();
  await expect(page.getByText("DATOS 100 % SINTÉTICOS")).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Serie diaria de Recuperación para turno Todos" }),
  ).toBeVisible();

  const filters = page.getByRole("group", { name: "Filtro de turno" });
  await filters.getByRole("button", { name: "B", exact: true }).click();
  await expect(filters.getByRole("button", { name: "B", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByRole("img", { name: "Serie diaria de Recuperación para turno B" }),
  ).toBeVisible();
  await expect(
    page.getByText("Registros válidos").locator("..").getByText("20", { exact: true }),
  ).toBeVisible();

  await page
    .getByRole("group", { name: "Indicador del gráfico" })
    .getByRole("button", { name: "Energía específica" })
    .click();
  await expect(
    page.getByRole("img", { name: "Serie diaria de Energía específica para turno B" }),
  ).toBeVisible();
  await expect(page.getByText(/excluido por campo vacío/)).toBeVisible();
});
