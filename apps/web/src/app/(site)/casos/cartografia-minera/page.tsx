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
import { ChileMiningMap } from "@/components/lab/chile-mining-map";
import { CHILE_FEATURE, YACIMIENTOS } from "@/lib/cartografia-minera";

export const metadata: Metadata = {
  title: "Caso de estudio | Cartografía minera de Chile con SIG",
  description:
    "De Natural Earth y un CSV curado a un mapa interactivo del cobre chileno: capas verificables, flujo reproducible con QGIS y publicación sin servicios de terceros.",
  alternates: { canonical: "/casos/cartografia-minera" },
};

const anchors = [
  { id: "pregunta", label: "El desafío" },
  { id: "fuentes", label: "Datos y procedencia" },
  { id: "flujo", label: "Flujo de trabajo con QGIS" },
  { id: "mapa", label: "Mapa interactivo" },
  { id: "verificacion", label: "Capas y verificación" },
  { id: "limites", label: "Alcance y límites" },
];

export default function CartografiaMineraPage() {
  const total = YACIMIENTOS.length;
  const codelco = YACIMIENTOS.filter((item) => item.operator === "Codelco").length;
  const privadas = total - codelco;
  const polygonCount = CHILE_FEATURE.geometry.coordinates.length;

  return (
    <CaseStudyDocument
      number="03"
      category="Geoinformación y SIG"
      title="Cartografía minera de Chile, del SIG al navegador"
    >
      <CaseStudyHeader
        number="03"
        category="Geoinformación y SIG"
        title="Cartografía minera de Chile, del SIG al navegador"
        lead="Un flujo completo de geoinformación: capas abiertas, recorte reproducible, publicación verificable y un mapa interactivo que no depende de teselas ni de servicios de terceros."
        sourceType="Natural Earth (dominio público) + coordenadas aproximadas"
        horizon="Chile continental · 14 faenas de cobre"
        technologies={["QGIS", "GeoJSON", "Natural Earth", "React · SVG · d3-geo"]}
        primaryHref="#mapa"
        primaryText="Explorar el mapa"
      />

      <CaseStudyBody anchors={anchors}>
        <CaseStudySection
          id="pregunta"
          eyebrow="01 / Desafío"
          title="Publicar un mapa honesto: ni más preciso de lo que es, ni más pobre de lo posible"
        >
          <p className="case-prose">
            Un mapa web suele esconder dos cosas: de dónde salen sus coordenadas y qué tan
            confiables son. Este caso invierte el orden: primero la procedencia y la incertidumbre,
            después el dibujo. El resultado es una capa de faenas de cobre de Chile que puede
            abrirse en QGIS con un doble clic y un mapa interactivo autoalojado en este sitio.
          </p>
          <div className="case-reading-grid">
            <div>
              <span className="case-reading-label">Faenas representadas</span>
              <strong>{total}</strong>
              <p>14 faenas de cobre de las regiones Tarapacá a O&apos;Higgins.</p>
            </div>
            <div>
              <span className="case-reading-label">Codelco vs. privadas</span>
              <strong>
                {codelco} / {privadas}
              </strong>
              <p>Clasificación binaria por clase de operador; sin cifras de propiedad.</p>
            </div>
            <div>
              <span className="case-reading-label">Partes de la capa Chile</span>
              <strong>{polygonCount}</strong>
              <p>
                Polígonos de Natural Earth 50m tras excluir Pascua, Juan Fernández y la Antártica.
              </p>
            </div>
          </div>
        </CaseStudySection>

        <CaseStudySection
          id="fuentes"
          eyebrow="02 / Procedencia"
          title="De dónde sale cada geometría"
        >
          <p className="case-prose">
            El límite de Chile proviene de <strong>Natural Earth 50m Admin 0</strong>, un conjunto
            de datos cartográficos de dominio público, obtenido a través del paquete npm{" "}
            <code>world-atlas@2.0.2</code> (<code>countries-50m.json</code>, ISO 152) y recortado a
            Chile continental. No requiere licencia ni atribución obligatoria; la agradecemos:{" "}
            <em>Made with Natural Earth</em>.
          </p>
          <p className="case-prose">
            Los puntos de las faenas son de <strong>elaboración propia</strong>: coordenadas
            aproximadas del distrito (±10 km), recopiladas de literatura y fuentes públicas, con
            región, mineral (Cu, Cu-Mo, Cu-Au), método general (rajo, subterránea o mixta) y clase
            de operador. <strong>No son datos de Sernageomin ni de Cochilco</strong>, no incluyen
            producción, reservas ni propiedad, y no deben usarse para decisiones operativas, legales
            o de inversión.
          </p>
          <p className="case-prose">
            Todo está en <strong>EPSG:4326</strong> (WGS 84, longitud X y latitud Y) para que QGIS,
            GDAL y cualquier SIG lo abran sin sorpresas. El sitio sirve las capas desde{" "}
            <code>/demos/cartografia-minera/</code>; ninguna tesela ni servicio de mapas externo
            interviene en el renderizado.
          </p>
        </CaseStudySection>

        <CaseStudySection
          id="flujo"
          eyebrow="03 / Flujo de trabajo"
          title="Cómo se construye la capa, en QGIS y en este repo"
        >
          <p className="case-prose">
            El mismo resultado puede reproducirse en QGIS Desktop con la guía descargable de la
            sección 05. En este repositorio, la generación de la geometría está automatizada para
            que sea verificable; la simbología y la lectura del mapa quedan documentadas abajo.
          </p>
          <CaseStudyProcess
            stages={[
              {
                title: "Adquirir las capas",
                detail:
                  "Chile desde Natural Earth 50m (world-atlas@2.0.2); faenas desde un CSV curado y versionado en el repo.",
              },
              {
                title: "En QGIS Desktop",
                detail:
                  "Proyecto en EPSG:4326; carga de CSV/GeoJSON; simbología categórica por operador; etiquetas con halo; composición A4 con leyenda y norte.",
              },
              {
                title: "Generar la capa del sitio",
                detail:
                  "node scripts/prepare-cartografia-minera.mjs --write selecciona los polígonos continentales, redondea a 4 decimales (~10 m) y sincroniza src/lib y public/demos.",
              },
              {
                title: "Verificar",
                detail:
                  "--check detecta desfase entre el script y los artefactos; las pruebas unitarias validan ids únicos, ventana continental y tipos de dato.",
              },
              {
                title: "Publicar",
                detail:
                  "El mapa se renderiza con SVG y d3-geo (Mercator ajustada con fitExtent); el CSP no cambia y no hay iframes ni teselas externas.",
              },
            ]}
          />
          <div className="case-code-panel">
            <div className="case-code-heading">
              <span>Regenerar o verificar la capa</span>
              <span>Node.js ≥ 22</span>
            </div>
            <pre>
              <code>{`# desde la raíz del repo
node scripts/prepare-cartografia-minera.mjs --check
pnpm vitest run src/lib/cartografia-minera.test.ts`}</code>
            </pre>
            <p>
              <code>--check</code> falla si los archivos publicados no coinciden con la fuente
              regenerada. No descarga nada nuevo: usa <code>world-atlas</code> desde el lockfile.
            </p>
          </div>
        </CaseStudySection>

        <CaseStudySection id="mapa" eyebrow="04 / Interactivo" title="Explora el mapa">
          <p className="case-prose">
            Filtra por clase de operador y selecciona una faena en el mapa o en la lista. Los puntos
            y el polígono son vectores locales: la página no contacta servicios de mapas.
          </p>
          <ChileMiningMap />
        </CaseStudySection>

        <CaseStudySection
          id="verificacion"
          eyebrow="05 / Transparencia"
          title="Descarga las capas y ábrelas en tu SIG"
        >
          <p className="case-prose">
            Las mismas capas del mapa, en formatos abiertos, con una guía paso a paso para cargarlas
            en QGIS Desktop y componer una lámina A4 de publicación.
          </p>
          <div className="case-download-grid">
            <a
              href="/demos/cartografia-minera/yacimientos.geojson"
              download
              className="case-download"
            >
              <span className="case-download-type">GeoJSON / Puntos</span>
              <strong>Faenas</strong>
              <span>14 puntos con región, mineral, método y clase de operador.</span>
              <b aria-hidden="true">↓</b>
            </a>
            <a href="/demos/cartografia-minera/yacimientos.csv" download className="case-download">
              <span className="case-download-type">CSV / EPSG:4326</span>
              <strong>Faenas en CSV</strong>
              <span>Separador «;», campos longitud_x y latitud_y, listo para QGIS o GDAL.</span>
              <b aria-hidden="true">↓</b>
            </a>
            <a href="/demos/cartografia-minera/chile.geojson" download className="case-download">
              <span className="case-download-type">GeoJSON / Polígono</span>
              <strong>Chile continental</strong>
              <span>Natural Earth 50m recortado y redondeado a 4 decimales.</span>
              <b aria-hidden="true">↓</b>
            </a>
            <a href="/demos/cartografia-minera/README.md" download className="case-download">
              <span className="case-download-type">Guía / Markdown</span>
              <strong>Paso a paso en QGIS</strong>
              <span>Carga de capas, CRS, simbología categórica y composición A4.</span>
              <b aria-hidden="true">↓</b>
            </a>
          </div>
        </CaseStudySection>

        <CaseStudySection
          id="limites"
          eyebrow="06 / Pensamiento crítico"
          title="Qué demuestra y qué no"
        >
          <div className="case-limits">
            <div>
              <h3>Capacidades demostradas</h3>
              <p>
                Adquisición y recorte de fuentes abiertas, publicación reproducible de capas, uso de
                EPSG:4326, simbología por categoría y renderizado SVG accesible (teclado y lector de
                pantalla) sin depender de proveedores de mapas.
              </p>
            </div>
            <div>
              <h3>Lo que no se puede concluir</h3>
              <p>
                Ubicación oficial de concesiones o pertenencias, límites de propiedad, tamaño o
                valor de cada faena, ni vigencia legal de ninguna explotación. Tampoco hay
                producción, empleo ni inversión representada.
              </p>
            </div>
          </div>
          <p className="case-prose">
            Para análisis jurídicos o de inversión se requieren los catastros oficiales vigentes
            (Sernageomin y Cochilco) y validación en terreno. Esta capa es una pieza de comunicación
            de datos, no un instrumento de gestión.
          </p>
          <CaseStudyNext
            href="/indicadores-mineros"
            label="Explorar también / caso 02"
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
