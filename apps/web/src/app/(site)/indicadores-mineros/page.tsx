import type { Metadata } from "next";
import Link from "next/link";
import {
  CaseStudyBody,
  CaseStudyDocument,
  CaseStudyHeader,
  CaseStudyNext,
  CaseStudyProcess,
  CaseStudySection,
} from "@/components/case-study";
import { ChileMiningIndicators } from "@/components/lab/chile-mining-indicators";
import { fetchChileMiningExports, WORLD_BANK_INDICATOR, WORLD_BANK_SOURCE } from "@/lib/mining-wdi";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Caso de estudio | Minería chilena y datos abiertos",
  description:
    "De la API del Banco Mundial a un tablero verificable de exportaciones de menas y metales de Chile, con validación de datos y backtesting.",
  alternates: { canonical: "/indicadores-mineros" },
};

const anchors = [
  { id: "pregunta", label: "Pregunta de análisis" },
  { id: "metodo", label: "Flujo de trabajo" },
  { id: "datos", label: "Dashboard de datos" },
  { id: "fuentes", label: "Fuente y código" },
  { id: "interpretacion", label: "Interpretación" },
];

export default async function MiningIndicatorsPage() {
  const result = await fetchChileMiningExports()
    .then((observations) => ({ observations, error: false }))
    .catch(() => ({ observations: [], error: true }));

  return (
    <CaseStudyDocument
      number="02"
      category="Datos abiertos y minería"
      title="De una API pública a un análisis verificable"
    >
      <CaseStudyHeader
        number="02"
        category="Datos abiertos y minería"
        title="De una API pública a un análisis verificable"
        lead="Una demostración de extracción, limpieza y análisis de series históricas: trabajar con datos reales también significa conservar su procedencia, reconocer vacíos y evitar conclusiones injustificadas."
        sourceType="Banco Mundial / WDI · CC BY 4.0"
        horizon="Chile · consulta 2000–2025"
        technologies={["API HTTP", "TypeScript", "React", "Power Query"]}
        primaryHref="#datos"
        primaryText="Explorar los datos"
      />

      <CaseStudyBody anchors={anchors}>
        <CaseStudySection
          id="pregunta"
          eyebrow="01 / Pregunta"
          title="¿Qué puede y qué no puede decir este indicador?"
        >
          <p className="case-prose">
            El objetivo es observar la proporción del valor de las exportaciones de menas y metales
            respecto de las exportaciones totales de mercancías de Chile. Esta relación puede
            cambiar por múltiples causas y no equivale a la producción minera ni a la cotización de
            una materia prima.
          </p>
          <div className="case-limits">
            <div>
              <h3>Pregunta defendible</h3>
              <p>
                Cómo evoluciona la participación de las menas y los metales, y qué tan estable es
                una referencia temporal simple.
              </p>
            </div>
            <div>
              <h3>No es una medida de</h3>
              <p>
                Toneladas producidas, productividad de una planta, recuperación metalúrgica ni
                exportaciones de cobre exclusivamente.
              </p>
            </div>
          </div>
        </CaseStudySection>

        <CaseStudySection
          id="metodo"
          eyebrow="02 / Método"
          title="Una cadena de datos que se puede revisar"
        >
          <p className="case-prose">
            La aplicación obtiene observaciones de un servicio oficial. Después filtra valores
            ausentes o incompatibles, ordena la serie por año y calcula diferencias solo entre
            períodos consecutivos. Si falla la fuente externa, comunica el error en vez de inventar
            datos.
          </p>
          <CaseStudyProcess
            stages={[
              {
                title: "Fuente oficial",
                detail:
                  "Consulta HTTP al indicador TX.VAL.MMTL.ZS.UN del Banco Mundial, acotada al período 2000–2025.",
              },
              {
                title: "Calidad",
                detail:
                  "Validación de formato, año, porcentaje numérico y ausencia de valores nulos; no se imputan datos.",
              },
              {
                title: "Exploración",
                detail:
                  "Visualización interactiva de participación, cambio anual y últimos registros observados.",
              },
              {
                title: "Referencia estadística",
                detail:
                  "Media móvil de tres años evaluada retrospectivamente contra la persistencia del año anterior, mediante error absoluto medio (MAE).",
              },
            ]}
          />
          <div className="case-code-panel">
            <div className="case-code-heading">
              <span>Indicador y unidad</span>
              <span>WDI</span>
            </div>
            <code>{WORLD_BANK_INDICATOR}</code>
            <p>
              Ores and metals exports (% of merchandise exports). Los cambios interanuales se
              expresan en puntos porcentuales, no en porcentajes relativos.
            </p>
          </div>
        </CaseStudySection>

        <CaseStudySection
          id="datos"
          eyebrow="03 / Interactividad"
          title="Explora la evolución histórica"
        >
          <p className="case-prose">
            Selecciona el período inicial y alterna entre participación y variación anual. Los
            valores se consultan desde el Banco Mundial; su disponibilidad y año más reciente
            dependen de la fuente externa.
          </p>
          <div className="case-embed">
            {result.error ? (
              <section aria-label="Fuente no disponible" className="case-data-error">
                <p className="case-section-eyebrow">Estado de la fuente / sin datos</p>
                <h3>La fuente no está disponible temporalmente</h3>
                <p>
                  No se pudieron recuperar observaciones del Banco Mundial. Esta demostración no
                  sustituye datos reales por valores sintéticos. Puedes consultar la fuente oficial
                  directamente.
                </p>
                <a href={WORLD_BANK_SOURCE} target="_blank" rel="noopener noreferrer">
                  Consultar fuente oficial ↗
                </a>
              </section>
            ) : (
              <ChileMiningIndicators observations={result.observations} />
            )}
          </div>
        </CaseStudySection>

        <CaseStudySection
          id="fuentes"
          eyebrow="04 / Reproducibilidad"
          title="De dónde salen los datos"
        >
          <p className="case-prose">
            Fuente: Banco Mundial, World Development Indicators, indicador{" "}
            <code>{WORLD_BANK_INDICATOR}</code>, con información estadística de UN Comtrade/WITS.
            Los datos se ofrecen con atribución bajo CC BY 4.0. El proyecto incluye una
            transformación de ejemplo en Power Query para importar la API en Power BI.
          </p>
          <div className="case-download-grid">
            <a
              className="case-download"
              href={WORLD_BANK_SOURCE}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="case-download-type">Banco Mundial / Fuente</span>
              <strong>Ver el indicador original</strong>
              <span>Definición, metodología y datos actualizados en la fuente.</span>
              <b aria-hidden="true">↗</b>
            </a>
            <a className="case-download" href="/demos/datos-mineros/power-query.m" download>
              <span className="case-download-type">Power Query / M</span>
              <strong>Descargar consulta</strong>
              <span>Ejemplo de importación; no se declara un archivo PBIX probado.</span>
              <b aria-hidden="true">↓</b>
            </a>
          </div>
          <p className="case-prose">
            Las validaciones, los cálculos y las pruebas están escritos en TypeScript. El
            repositorio principal continúa privado. La página muestra la procedencia de los datos,
            pero no atribuye el indicador a una investigación propia.
          </p>
        </CaseStudySection>

        <CaseStudySection
          id="interpretacion"
          eyebrow="05 / Criterio analítico"
          title="Un gráfico no es una explicación causal"
        >
          <div className="case-limits">
            <div>
              <h3>Qué sí permite evaluar</h3>
              <p>
                Tendencias descriptivas, años faltantes y errores retrospectivos de una referencia
                estadística sencilla.
              </p>
            </div>
            <div>
              <h3>Qué queda fuera</h3>
              <p>
                Proyecciones validadas, efectos causales, rentabilidad de una empresa y conclusiones
                sobre operación de plantas.
              </p>
            </div>
          </div>
          <p className="case-prose">
            La evaluación retrospectiva utiliza únicamente los tres años previos para cada
            estimación y compara su error con el de repetir el último dato conocido. Esta
            comparación no implica capacidad de anticipar shocks económicos ni resultados futuros.
          </p>
          <CaseStudyNext
            href="/casos/analitica-industrial"
            label="Explorar también / caso 01"
            title="Analítica de procesos industriales"
          />
          <Link className="case-back-link" href="/#ingenieria-y-datos">
            ← Volver al portafolio de Ingeniería y Datos
          </Link>
        </CaseStudySection>
      </CaseStudyBody>
    </CaseStudyDocument>
  );
}
