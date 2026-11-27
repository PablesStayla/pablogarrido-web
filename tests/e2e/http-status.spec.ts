import { expect, test } from "@playwright/test";

/**
 * Un slug inexistente debe responder 404 de verdad, no la página «no encontrada»
 * con 200 («soft 404»). Pasaba porque un loading.tsx envolvía la ficha: Next
 * empieza a transmitir con 200 antes de que la página llame a notFound().
 * Por eso los listados tienen su loading.tsx dentro del grupo (con-esqueleto)
 * y las fichas [slug] no tienen ninguno.
 */
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

for (const ruta of ["/cursos/no-existe", "/proyectos/no-existe"]) {
  test(`${ruta} responde 404 real a navegadores y a Googlebot`, async ({ request }) => {
    const navegador = await request.get(ruta);
    expect(navegador.status()).toBe(404);
    expect(await navegador.text()).toContain("Página no encontrada");
    const bot = await request.get(ruta, { headers: { "user-agent": GOOGLEBOT } });
    expect(bot.status()).toBe(404);
  });
}

test("los listados, la página de gracias y una ficha real siguen respondiendo 200", async ({
  request,
}) => {
  for (const ruta of ["/cursos", "/proyectos", "/cursos/gracias"]) {
    expect((await request.get(ruta)).status(), ruta).toBe(200);
  }
  const listado = await (await request.get("/proyectos")).text();
  const ficha = /href="(\/proyectos\/[a-z0-9-]+)"/.exec(listado)?.[1];
  expect(ficha, "el listado de proyectos enlaza al menos una ficha").toBeTruthy();
  expect((await request.get(ficha as string)).status()).toBe(200);
});
