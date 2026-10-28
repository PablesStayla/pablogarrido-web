import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const web = path.join(root, "apps/web/src/app");
const admin = path.join(root, "apps/admin/src/app");

const fail = (msg) => { throw new Error(`[split] ${msg}`); };
const mustExist = (p) => { if (!existsSync(path.join(root, p))) fail(`falta ${p}`); };

for (const p of [
  "apps/web/src/app/(site)/page.tsx",
  "apps/web/src/app/api/analytics/route.ts",
  "apps/admin/src/app/admin/(auth)/login/page.tsx",
  "apps/admin/src/app/admin/(panel)/layout.tsx",
  "apps/admin/src/proxy.ts",
  "src/lib/actions/contact.ts",
  "src/lib/actions/messages.ts",
]) mustExist(p);
for (const p of [
  "src/app", "src/proxy.ts",
  "apps/web/src/app/admin",
  "apps/admin/src/app/(site)",
  "apps/admin/src/app/api",
]) {
  if (existsSync(path.join(root, p))) fail(`ruta no aislada: ${p}`);
}

function assertIdentical(directory, targetDirectory) {
  for (const entry of readdirSync(path.join(root, directory), { withFileTypes: true })) {
    const source = path.join(directory, entry.name);
    const target = path.join(targetDirectory, entry.name);
    if (entry.isDirectory()) {
      if (!existsSync(path.join(root, target))) fail(`no hay directorio ${target}`);
      assertIdentical(source, target);
    } else if (entry.isFile()) {
      mustExist(target);
      const a = readFileSync(path.join(root, source));
      const b = readFileSync(path.join(root, target));
      if (!a.equals(b)) fail(`archivos desincronizados: ${source}, ${target}`);
    }
  }
}
assertIdentical("drizzle", "apps/web/drizzle");
assertIdentical("drizzle", "apps/admin/drizzle");
assertIdentical("public", "apps/web/public");
const publicContact = readFileSync(path.join(root, "src/lib/actions/contact.ts"), "utf8");
if (/requireAdminSession|toggleMessageRead|deleteMessage/.test(publicContact)) fail("acción pública incluye funciones privadas");
console.log("[split] web y admin aislados; migraciones y activos sincronizados.");
