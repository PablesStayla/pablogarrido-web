import { expect, test } from "@playwright/test";
import { appReady } from "./helpers";

// En dev (Turbopack) la primera llamada compila la ruta /api/assistant y puede
// superar el timeout de 30 s del test: se calienta la ruta de forma
// best-effort antes de interactuar. También scopeamos las aserciones de
// contenido DENTRO del diálogo para que "CODELCO" no pueda casar con el héroe
// de la portada (la prueba dejaría de probar el asistente).

test.setTimeout(90_000);

test("asistente: responde con contenido real sin claves externas", async ({ page }) => {
  await appReady(page, "/");
  await page
    .context()
    .request.post(`${new URL(page.url()).origin}/api/assistant`, {
      headers: {
        Origin: new URL(page.url()).origin,
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
      },
      data: { locale: "es", messages: [{ role: "user", content: "Hola" }] },
      timeout: 60_000,
    })
    .catch(() => {
      // best effort: si el calentamiento falla, el test intenta igual y fallaría
      // con un mensaje de timeout mucho más claro en el paso del diálogo.
    });
  await page.getByRole("button", { name: "Abrir asistente" }).click();
  const dialog = page.getByRole("dialog", { name: "Asistente de Pablo" });
  await dialog.getByRole("button", { name: "¿Cuál es la experiencia de Pablo?" }).click();
  await expect(dialog.getByText(/CODELCO/).first()).toBeVisible({ timeout: 20000 });
  // tras el primer turno los chips desaparecen; la segunda pregunta va por el input
  const input = dialog.getByLabel(/Pregúntame sobre Pablo/i);
  await input.fill("Explícame la flotación");
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.getByText(/colector|hidrofobicidad/i).first()).toBeVisible({
    timeout: 20000,
  });
});

test("asistente: Escape cierra y devuelve el foco al botón", async ({ page }) => {
  await appReady(page, "/");
  const fab = page.getByRole("button", { name: "Abrir asistente" });
  await fab.click();
  // el foco pasa al campo del panel al abrir; Escape se prueba desde ahí,
  // como lo haría una persona con teclado
  const dialog = page.getByRole("dialog", { name: "Asistente de Pablo" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/Pregúntame sobre Pablo/i)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(fab).toBeFocused();
});
