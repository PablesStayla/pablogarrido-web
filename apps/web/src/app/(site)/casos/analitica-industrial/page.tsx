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
import { IndustrialAnalytics } from "@/components/lab/industrial-analytics";
import demo from "@/lib/industrial-demo.json";

export const metadata: Metadata = {
  title: "Caso de estudio | Analítica de procesos industriales",
  description:
    "Demostración verificable de analítica industrial con datos 100 % sintéticos, Python, SQLite, visualización y controles de calidad.",
  alternates: { canonical: "/casos/analitica-industrial" },
};

const navigation = [
  { id: "problema", label: "Problema y objetivo" },
  { id: "metodologia", label: "Metodología" },
  { id: "demostracion", label: "Demo interactiva" },
  { id: "verificacion", label: "Código y datos" },
  { id: "limites", label: "Alcance y límites" },
];

export default function IndustrialCaseStudyPage() {
  const { quality, summary } = demo;
  const validPercent = (quality.validos / quality.recibidos) * 100;

  return (
    <CaseStudyDocument
      number="01"
      category="Analítica de procesos"
      title="De datos operacionales a decisiones de ingeniería"
    >
      <CaseStudyHeader
        number="01"
        category="Analítica de procesos"
        title="De datos operacionales a decisiones de ingeniería"
        lead="Un flujo completo de trabajo: generar un conjunto de datos de ejemplo, detectar inconsistencias, calcular indicadores y convertir los resultados en un tablero que pueda examinarse."
        sourceType="100 % sintética · planta ficticia"
        horizon="21 días · tres turnos por día"
        technologies={["Python", "SQLite / SQL", "React", "TypeScript"]}
        primaryHref="#demostracion"
        primaryText="Explorar el dashboard"
      />

      <CaseStudyBody anchors={navigation}>
        <CaseStudySection
          id="problema"
          eyebrow="01 / Contexto"
          title="La decisión empieza por la calidad del dato"
        >
          <p className="case-prose">
            Un tablero operacional solo es útil cuando se conoce el origen de sus datos, se
            controlan los registros inválidos y se comprende qué representa cada indicador. Este
            proyecto construye un ejemplo transparente de ese proceso, no una supuesta optimización
            de una planta real.
          </p>
          <div className="case-reading-grid">
            <div>
              <span className="case-reading-label">Registros de origen</span>
              <strong>{quality.recibidos}</strong>
              <p>21 días × 3 turnos, generados mediante reglas deterministas.</p>
            </div>
            <div>
              <span className="case-reading-label">Cobertura válida</span>
              <strong>
                {validPercent.toLocaleString("es-CL", { maximumFractionDigits: 1 })} %
              </strong>
              <p>{quality.validos} registros aceptados; uno excluido por dato faltante.</p>
            </div>
            <div>
              <span className="case-reading-label">Alertas de ejemplo</span>
              <strong>{summary.alertas}</strong>
              <p>Una observación supera un umbral artificial de potencia.</p>
            </div>
          </div>
        </CaseStudySection>

        <CaseStudySection
          id="metodologia"
          eyebrow="02 / Arquitectura"
          title="Del CSV al análisis reproducible"
        >
          <p className="case-prose">
            El procesamiento se ejecuta con Python y SQLite. Primero se valida cada observación y
            luego se calculan los indicadores sobre los registros aceptados. Las series diarias
            provienen de consultas SQL; React solo las presenta y permite filtrarlas.
          </p>
          <CaseStudyProcess
            stages={[
              {
                title: "Datos de origen",
                detail:
                  "Mediciones sintéticas por día y turno, con un campo faltante y un valor atípico introducidos intencionalmente.",
              },
              {
                title: "Validación en Python",
                detail:
                  "Comprobación de campos obligatorios, rangos de operación, coherencia de leyes y claves duplicadas.",
              },
              {
                title: "Cálculo metalúrgico",
                detail:
                  "Recuperación por fórmula de dos productos y razones específicas de energía y agua.",
              },
              {
                title: "Agregación SQL",
                detail:
                  "SQLite agrupa por fecha y calcula medias simples y conteos sin rellenar valores descartados.",
              },
              {
                title: "Visualización",
                detail:
                  "React presenta un dashboard por turno con indicadores, alertas y trazabilidad del registro rechazado.",
              },
            ]}
          />
          <div className="case-code-panel">
            <div className="case-code-heading">
              <span>Fórmula utilizada · recuperación de dos productos</span>
              <span>Modelo demostrativo</span>
            </div>
            <code>R (%) = 100 · c(f − t) / [f(c − t)]</code>
            <p>
              f = ley de alimentación; c = ley de concentrado; t = ley de relave. Supone un balance
              consistente de dos productos. No se estima incertidumbre experimental.
            </p>
          </div>
        </CaseStudySection>

        <CaseStudySection id="demostracion" eyebrow="03 / Demo" title="Explora los indicadores">
          <p className="case-prose">
            Cambia el turno o el indicador para examinar las diferencias. La demo utiliza
            exactamente los datos procesados del caso; no genera nuevas cifras en cada visita.
          </p>
          <div className="case-embed">
            <IndustrialAnalytics />
          </div>
        </CaseStudySection>

        <CaseStudySection
          id="verificacion"
          eyebrow="04 / Transparencia"
          title="Revisa los archivos de trabajo"
        >
          <p className="case-prose">
            Puedes consultar el CSV y el script utilizados en esta demostración. Ambos se publican
            como materiales sintéticos de aprendizaje, sin información de empresas ni investigación
            confidencial.
          </p>
          <div className="case-download-grid">
            <a
              href="/demos/analitica-industrial/datos_sinteticos.csv"
              download
              className="case-download"
            >
              <span className="case-download-type">CSV / Datos</span>
              <strong>Datos de origen</strong>
              <span>63 registros originales, incluido el campo faltante.</span>
              <b aria-hidden="true">↓</b>
            </a>
            <a href="/demos/analitica-industrial/pipeline.py" download className="case-download">
              <span className="case-download-type">Python / Código</span>
              <strong>Pipeline reproducible</strong>
              <span>Validación, transformaciones y consultas SQLite.</span>
              <b aria-hidden="true">↓</b>
            </a>
          </div>
          <div className="case-code-panel">
            <div className="case-code-heading">
              <span>SQL real del proyecto</span>
              <span>Agregación</span>
            </div>
            <pre>
              <code>{`SELECT fecha, COUNT(*) AS muestras,
       ROUND(AVG(recovery_pct), 2) AS recovery_pct,
       ROUND(AVG(energy_kwh_t), 2) AS energy_kwh_t
FROM shift_metrics
GROUP BY fecha
ORDER BY fecha;`}</code>
            </pre>
            <p>
              Extracto ilustrativo de la consulta SQLite; el script descargable contiene también la
              variable de agua específica.
            </p>
          </div>
          <div className="case-code-panel">
            <div className="case-code-heading">
              <span>Ejecutar con los dos archivos descargados en una misma carpeta</span>
              <span>Python 3</span>
            </div>
            <pre>
              <code>python3 pipeline.py --csv datos_sinteticos.csv</code>
            </pre>
            <p>
              El programa imprime el reporte de calidad y los indicadores en JSON. No requiere
              paquetes adicionales.
            </p>
          </div>
          <p className="case-prose">
            El repositorio principal permanece privado mientras se revisa su publicación. El script
            disponible en esta página es ejecutable con los datos de ejemplo descargados.
          </p>
        </CaseStudySection>

        <CaseStudySection
          id="limites"
          eyebrow="05 / Pensamiento crítico"
          title="Qué demuestra y qué no"
        >
          <div className="case-limits">
            <div>
              <h3>Capacidades demostradas</h3>
              <p>
                Validación, análisis con Python y SQL, cálculos de ingeniería, pruebas y
                presentación interactiva de datos.
              </p>
            </div>
            <div>
              <h3>Lo que no se puede concluir</h3>
              <p>
                Ni mejoras reales de recuperación ni ahorro energético, causalidad, rendimiento
                predictivo o experiencia como operador de planta.
              </p>
            </div>
          </div>
          <p className="case-prose">
            Una decisión industrial real requeriría mediciones trazables, incertidumbre, balance de
            masa auditado, criterios operacionales validados y evaluación en terreno.
          </p>
          <CaseStudyNext
            href="/indicadores-mineros"
            label="Siguiente caso / 02"
            title="Minería chilena con datos públicos reales"
          />
          <Link className="case-back-link" href="/#ingenieria-y-datos">
            ← Volver al portafolio de Ingeniería y Datos
          </Link>
        </CaseStudySection>
      </CaseStudyBody>
    </CaseStudyDocument>
  );
}
