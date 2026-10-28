import { expect, test } from "@playwright/test";

test("los despliegues tienen rutas aisladas y el panel no está en la web", async ({ request }) => {
  const web = "http://localhost:3100";
  const admin = "http://localhost:3101";
  const [publicAdmin, adminCv, adminLogin, publicHome, adminRoot] = await Promise.all([
    request.get(`${web}/admin`, { maxRedirects: 0 }),
    request.get(`${admin}/cv`, { maxRedirects: 0 }),
    request.get(`${admin}/admin/login`),
    request.get(web),
    request.get(admin, { maxRedirects: 0 }),
  ]);
  expect(publicAdmin.status()).toBe(404);
  expect(adminCv.status()).toBe(404);
  expect(adminLogin.status()).toBe(200);
  expect(publicHome.status()).toBe(200);
  expect([307, 308]).toContain(adminRoot.status());
  expect(adminRoot.headers().location ?? "").toMatch(/\/admin$/);
});
