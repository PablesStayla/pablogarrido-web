import { copyFileSync } from "node:fs";
import { chromium } from "@playwright/test";

// La web sirve apps/web/public; public/ (raíz) es su espejo exacto (pnpm check:split).
const SERVED_PDF = "apps/web/public/cv-pablo-garrido.pdf";
const MIRROR_PDF = "public/cv-pablo-garrido.pdf";

// Ejecutar con el servidor local activo. El CV maestro nunca se publica ni modifica.
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === "win32" ? { channel: "msedge" } : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const base = process.env.CV_BASE_URL ?? "http://localhost:3000";
  await page.goto(new URL("/cv", base).href, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print", colorScheme: "light", reducedMotion: "reduce" });
  // El tema explícito evita exportar colores oscuros de las preferencias del sistema.
  await page.evaluate(() => {
    document.documentElement.classList.remove("dark");
  });
  await page.pdf({
    path: SERVED_PDF,
    format: "A4",
    margin: { top: "18mm", bottom: "18mm", left: "12mm", right: "12mm" },
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate:
      '<div style="font-size:9px;text-align:center;width:100%;color:#666">Pablo Garrido · Ingeniero Civil Metalúrgico · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  copyFileSync(SERVED_PDF, MIRROR_PDF);
  console.log(`CV público actualizado: ${SERVED_PDF} (espejo en ${MIRROR_PDF})`);
} finally {
  await browser.close();
}
