import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Los reveals editoriales del portafolio usan `animation-timeline: view()` desde
// opacity .3 (estado transitorio, no de reposo). axe mediría fotogramas
// translúcidos y reportaría contrastes falsos; prefers-reduced-motion desactiva
// esas animaciones y deja el estado de reposo (opacity 1), que es lo que se
// audita. La preferencia reduced-motion es además un entorno de usuario canónico.
test.use({ reducedMotion: "reduce" });

/**
 * Accesibilidad automática (WCAG 2.0/2.1 nivel A y AA) en las páginas públicas
 * principales. Falla ante violaciones de impacto `serious` o `critical`;
 * las de impacto menor quedan en el log como aviso.
 */
const RUTAS = [
  { nombre: "portada", path: "/" },
  { nombre: "CV", path: "/cv" },
  { nombre: "proyectos", path: "/proyectos" },
  { nombre: "cursos", path: "/cursos" },
  { nombre: "laboratorio", path: "/laboratorio" },
];

for (const ruta of RUTAS) {
  test(`a11y: ${ruta.nombre} no tiene violaciones serias`, async ({ page }) => {
    await page.goto(ruta.path);
    // Sondeo de entorno: deja en el log el tema activo y el matchMedia real
    // del navegador de CI (clave para diagnosticar contrastes).
    const entorno = await page.evaluate(() => ({
      htmlClass: document.documentElement.className,
      prefersDark: window.matchMedia("(prefers-color-scheme: dark)").matches,
      themeStored: window.localStorage.getItem("theme"),
    }));
    console.log(`[a11y] entorno en ${ruta.path}:`, JSON.stringify(entorno));

    const resultados = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const serias = resultados.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    const menores = resultados.violations.filter(
      (violation) => violation.impact !== "serious" && violation.impact !== "critical",
    );
    if (menores.length > 0) {
      console.warn(
        `[a11y] avisos menores en ${ruta.path}:`,
        menores.map((violation) => violation.id).join(", "),
      );
    }
    expect(
      serias.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.length,
        help: violation.help,
        targets: violation.nodes.slice(0, 8).map((node) => ({
          selector: node.target,
          html: node.html.slice(0, 160),
          failureSummary: node.failureSummary?.slice(0, 220),
        })),
      })),
      `violaciones serias en ${ruta.path}`,
    ).toEqual([]);
  });
}
