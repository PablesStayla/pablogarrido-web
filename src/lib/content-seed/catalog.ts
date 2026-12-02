/** Curso de ejemplo de la semilla: ficha de venta, lecciones y plantilla. */
export const seedCourses = [
  {
    slug: "fundamentos-de-flotacion",
    title: "Fundamentos de flotación",
    summary:
      "Curso introductorio a la flotación por espumas: química de superficies, reactivos y variables de operación para leer resultados de laboratorio y de planta.",
    landingMd: `# Fundamentos de flotación

La flotación por espumas es el proceso de concentración más utilizado en la minería del cobre. Entender por qué una partícula se adhiere a una burbuja —y otra no— es la base para operar, optimizar y diagnosticar una planta concentradora.

En este curso revisarás la **química de superficies** que gobierna el proceso, el rol de los **reactivos** (colectores, espumantes y modificadores) y las **variables de operación** que se controlan a diario: granulometría, pH, aireación y tiempo de flotación.

El enfoque es aplicado: cada concepto se conecta con pruebas de flotación batch y con la operación industrial, para interpretar resultados y tomar decisiones con criterio metalúrgico.`,
    priceClp: 49990,
    status: "published",
  },
  {
    slug: "curso-borrador",
    title: "Curso en borrador",
    summary:
      "Curso aún no publicado: borrador de la ficha de venta que no debe aparecer en el catálogo público.",
    landingMd: `# Curso en borrador

Esta ficha es un borrador interno y aún no se ha publicado. No aparece en el catálogo público ni está disponible para compra.`,
    priceClp: 39990,
    status: "draft",
  },
];
export const seedLessons = [
  {
    slug: "introduccion-a-la-flotacion",
    title: "Introducción a la flotación",
    contentMd: `# Introducción a la flotación

La flotación es un proceso de separación que aprovecha diferencias en la **mojabilidad superficial** de las partículas: las hidrofóbicas se adhieren a burbujas de aire y ascienden con la espuma, mientras que las hidrofílicas permanecen en la pulpa.

## Componentes del sistema

- **Fase sólida**: mineral molido, con las especies de interés y la ganga.
- **Fase líquida**: agua con los reactivos disueltos.
- **Fase gaseosa**: burbujas de aire dispersas en la pulpa.

Al cerrar la lección podrás describir el circuito básico de flotación y reconocer el rol de cada fase en la separación.`,
  },
  {
    slug: "cinetica-de-flotacion",
    title: "Cinética de flotación",
    contentMd: `# Cinética de flotación

La velocidad con que una especie se recupera en la espuma se describe con modelos cinéticos de primer orden:

$$R = R_{\\infty} \\left(1 - e^{-kt}\\right)$$

donde $R$ es la recuperación acumulada, $R_{\\infty}$ la recuperación máxima alcanzable, $k$ la constante cinética y $t$ el tiempo de flotación.

## Lectura metalúrgica

- Una **constante $k$ alta** indica partículas liberadas, hidrofóbicas y de tamaño adecuado.
- Una **$k$ baja** puede reflejar problemas de liberación, granulometría, reactivos o arrastre de ganga.

Las pruebas de flotación batch entregan curvas de recuperación en función del tiempo, desde las que se estiman $k$ y $R_{\\infty}$ para comparar condiciones de operación de forma sistemática.`,
  },
];
export const seedTemplates = [
  {
    slug: "balance-de-masa",
    title: "Balance de masa — plantilla",
    descriptionMd:
      "Planilla Excel para construir balances de masa en circuitos de concentración: hojas de cálculo con fórmulas, diagrama de flujo y verificación de cierre por componente. Incluye instrucciones de uso y un ejemplo resuelto paso a paso.",
    priceClp: 9990,
    fileName: "balance-masa.xlsx",
    status: "published",
  },
];
