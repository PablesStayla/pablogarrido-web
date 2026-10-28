import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { expect, type Page, test } from "@playwright/test";
import { Pool } from "pg";
import { appReady, login } from "./helpers";

/**
 * Revocación de sesiones: subir `users.session_epoch` (lo que hace un cambio de
 * contraseña) debe cortar el acceso a todo el panel, también en navegación
 * suave dentro de la misma pestaña y sin dejar al usuario en un bucle de
 * redirecciones entre /admin y /admin/login.
 *
 * Cada prueba usa su propio usuario temporal para no interferir con las
 * sesiones del administrador que otras pruebas usan en paralelo.
 */

const scrypt = promisify(scryptCallback);
const PASSWORD = "clave-de-prueba-1234";

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString("hex")}`;
}

async function crearUsuarioTemporal(email: string) {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname))
    throw new Error("Las pruebas E2E requieren TEST_DATABASE_URL local");
  const db = new Pool({ connectionString: url, max: 1 });
  await db.query("DELETE FROM users WHERE email = $1", [email]);
  await db.query(
    "INSERT INTO users (email, name, password_hash, role, session_epoch, created_at) VALUES ($1, $2, $3, 'ADMIN', 0, now())",
    [email, "Sesión de prueba", await hashPassword(PASSWORD)],
  );
  return db;
}

async function revocarSesion(db: Pool, email: string) {
  await db.query("UPDATE users SET session_epoch = session_epoch + 1 WHERE email = $1", [email]);
}

async function iniciarSesionTemporal(page: Page, email: string) {
  await appReady(page, "/admin/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/admin");
}

test.describe("Revocación de sesión (epoch)", () => {
  test("una sesión revocada no puede leer datos al navegar por el sidebar", async ({ page }) => {
    const email = "revocada-nav@e2e.cl";
    const db = await crearUsuarioTemporal(email);
    try {
      await iniciarSesionTemporal(page, email);
      // Calienta la ruta destino (compilación on-demand en dev) y vuelve al dashboard.
      await page.goto("/admin/mensajes");
      await expect(page.getByRole("heading", { name: "Mensajes" })).toBeVisible();
      await page.goto("/admin");
      await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

      // Revoca la sesión: el epoch sube en la base (equivale a cambiar la contraseña).
      await revocarSesion(db, email);

      // Navegación suave desde el sidebar: debe terminar en el login utilizable.
      await page.locator('nav a[href="/admin/mensajes"]').click();
      await page.waitForURL("**/admin/login**");
      await expect(page.locator('input[name="email"]')).toBeVisible();
    } finally {
      await db.query("DELETE FROM users WHERE email = $1", [email]);
      await db.end();
    }
  });

  test("una sesión revocada no entra en bucle al cargar /admin directamente", async ({ page }) => {
    const email = "revocada-recarga@e2e.cl";
    const db = await crearUsuarioTemporal(email);
    try {
      await iniciarSesionTemporal(page, email);
      await revocarSesion(db, email);

      // Carga dura: /admin debe terminar en el login (sin ERR_TOO_MANY_REDIRECTS).
      await page.goto("/admin");
      await page.waitForURL("**/admin/login**");
      await expect(page.locator('input[name="email"]')).toBeVisible();
    } finally {
      await db.query("DELETE FROM users WHERE email = $1", [email]);
      await db.end();
    }
  });

  test("una sesión vigente que visita el login vuelve al panel", async ({ page }) => {
    await login(page);
    await page.goto("/admin/login");
    await page.waitForURL("**/admin");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });
});
