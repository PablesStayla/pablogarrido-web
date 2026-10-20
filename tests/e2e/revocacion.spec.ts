import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { createClient } from "@libsql/client";
import { expect, type Page, test } from "@playwright/test";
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
  const db = createClient({ url: "file:./data/e2e.db" });
  await db.execute("PRAGMA busy_timeout = 5000");
  await db.execute({ sql: "DELETE FROM users WHERE email = ?", args: [email] });
  await db.execute({
    sql: "INSERT INTO users (email, name, password_hash, role, session_epoch, created_at) VALUES (?, ?, ?, 'ADMIN', 0, ?)",
    args: [email, "Sesión de prueba", await hashPassword(PASSWORD), Date.now()],
  });
  return db;
}

async function revocarSesion(db: ReturnType<typeof createClient>, email: string) {
  await db.execute({
    sql: "UPDATE users SET session_epoch = session_epoch + 1 WHERE email = ?",
    args: [email],
  });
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
      await db.execute({ sql: "DELETE FROM users WHERE email = ?", args: [email] });
      db.close();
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
      await db.execute({ sql: "DELETE FROM users WHERE email = ?", args: [email] });
      db.close();
    }
  });

  test("una sesión vigente que visita el login vuelve al panel", async ({ page }) => {
    await login(page);
    await page.goto("/admin/login");
    await page.waitForURL("**/admin");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });
});
