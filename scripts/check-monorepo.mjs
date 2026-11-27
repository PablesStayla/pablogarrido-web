import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

const fail = (msg) => {
  throw new Error(`[split] ${msg}`);
};
const mustExist = (p) => {
  if (!existsSync(path.join(root, p))) fail(`falta ${p}`);
};

for (const p of [
  "apps/web/src/app/(site)/page.tsx",
  "apps/web/src/app/api/analytics/route.ts",
  "apps/admin/src/app/admin/(auth)/login/page.tsx",
  "apps/admin/src/app/admin/(panel)/layout.tsx",
  "apps/admin/src/proxy.ts",
  "src/lib/actions/contact.ts",
  "src/lib/actions/messages.ts",
])
  mustExist(p);
for (const p of [
  "src/app",
  "src/proxy.ts",
  "apps/web/src/app/admin",
  "apps/admin/src/app/(site)",
]) {
  if (existsSync(path.join(root, p))) fail(`ruta no aislada: ${p}`);
}

// El panel privado no debe exponer API pública. Única excepción: el endpoint de
// mantenimiento usado por Vercel Cron (Bearer CRON_SECRET). Cualquier otra ruta
// bajo apps/admin/src/app/api es una fuga de superficie no autorizada.
const ADMIN_API_PERMITIDAS = new Set([
  "apps/admin/src/app/api/cron/purge-analytics/route.ts",
  "apps/admin/src/app/api/cron/reindex-assistant/route.ts",
  "apps/admin/src/app/api/cron/ai-suggestions/route.ts",
]);
function assertAdminApiOnly(rel) {
  for (const entry of readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const child = `${rel}/${entry.name}`;
    if (entry.isDirectory()) {
      assertAdminApiOnly(child);
    } else if (entry.isFile() && !ADMIN_API_PERMITIDAS.has(child)) {
      fail(`apps/admin/src/app/api contiene ruta no autorizada: ${child}`);
    }
  }
}
const adminApiDir = path.join(root, "apps/admin/src/app/api");
if (existsSync(adminApiDir)) assertAdminApiOnly("apps/admin/src/app/api");

function assertSameFile(source, target) {
  mustExist(target);
  const a = readFileSync(path.join(root, source));
  const b = readFileSync(path.join(root, target));
  if (!a.equals(b)) fail(`archivos desincronizados: ${source}, ${target}`);
}

function assertIdentical(directory, targetDirectory) {
  for (const entry of readdirSync(path.join(root, directory), { withFileTypes: true })) {
    const source = path.join(directory, entry.name);
    const target = path.join(targetDirectory, entry.name);
    if (entry.isDirectory()) {
      if (!existsSync(path.join(root, target))) fail(`no hay directorio ${target}`);
      assertIdentical(source, target);
    } else if (entry.isFile()) {
      assertSameFile(source, target);
    }
  }
}
// Migraciones vive solo en la raíz: el admin y la web comparten el mismo esquema.
assertIdentical("public", "apps/web/public");
const publicContact = readFileSync(path.join(root, "src/lib/actions/contact.ts"), "utf8");
if (/requireAdminSession|toggleMessageRead|deleteMessage/.test(publicContact))
  fail("acción pública incluye funciones privadas");
console.log("[split] web y admin aislados; activos públicos web sincronizados.");
