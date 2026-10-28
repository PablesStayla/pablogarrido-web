import Link from "next/link";

const showcased = [
  {
    number: "01",
    eyebrow: "Ingeniería · Datos sintéticos",
    title: "Observatorio de procesos industriales",
    description:
      "De los registros por turno a indicadores interpretables: Python, controles de calidad, SQL y un tablero reproducible.",
    skills: ["Python", "SQL / SQLite", "Validación", "React"],
    href: "/casos/analitica-industrial",
    action: "Explorar el observatorio",
    notes: "Dataset ficticio, fórmulas y tests auditables",
    mode: "pipeline" as const,
  },
  {
    number: "02",
    eyebrow: "Analítica · Fuente pública real",
    title: "Minería chilena en datos abiertos",
    description:
      "Una serie histórica consultada desde el Banco Mundial, con tratamiento de valores ausentes y evaluación estadística retrospectiva.",
    skills: ["API pública", "TypeScript", "Series temporales", "Power Query"],
    href: "/indicadores-mineros",
    action: "Examinar los datos abiertos",
    notes: "Fuente atribuida, supuestos y límites del análisis",
    mode: "source" as const,
  },
];

function EvidenceDiagram({ mode }: { mode: "pipeline" | "source" }) {
  const nodes =
    mode === "pipeline"
      ? [
          { index: "A", label: "Mediciones" },
          { index: "B", label: "Python + SQL" },
          { index: "C", label: "Indicadores" },
        ]
      : [
          { index: "A", label: "API oficial" },
          { index: "B", label: "Validación" },
          { index: "C", label: "Análisis" },
        ];

  return (
    <div
      className="evidence-diagram"
      role="img"
      aria-label={nodes.map((node) => node.label).join(" → ")}
    >
      {nodes.map((node, index) => (
        <div className="evidence-diagram-segment" key={node.index}>
          <div className="evidence-node">
            <span className="evidence-node-index" aria-hidden="true">
              {node.index}
            </span>
            <span>{node.label}</span>
          </div>
          {index !== nodes.length - 1 ? (
            <span className="evidence-flow-arrow" aria-hidden="true">
              →
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/**
 * Guía para reclutadores: dos demostraciones con alcance explícito.
 * Evita confundir un ejercicio sintético con experiencia industrial.
 */
export function RecruiterShowcase() {
  return (
    <section
      className="evidence-section"
      id="ingenieria-y-datos"
      aria-labelledby="evidence-heading"
    >
      <div className="portfolio-container">
        <div className="evidence-head">
          <div>
            <p className="evidence-kicker">
              <span className="evidence-kicker-line" aria-hidden="true" />
              Portafolio verificable / Ingeniería + Datos
            </p>
            <h2 id="evidence-heading" className="evidence-heading">
              Menos promesas<span className="copper-dot">.</span>
              <br />
              <em>Más evidencia.</em>
            </h2>
          </div>
          <div className="evidence-intro">
            <p>
              Ingeniería metalúrgica, programación y criterio analítico. Dos casos que puedes abrir,
              examinar y contrastar con su metodología.
            </p>
            <Link className="evidence-inline-link" href="/cv">
              Revisar mi experiencia y formación <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>

        <div className="evidence-grid">
          {showcased.map((item, index) => (
            <article
              className={index === 0 ? "evidence-card evidence-card-dark" : "evidence-card"}
              key={item.number}
            >
              <div className="evidence-card-top">
                <span className="evidence-number">{item.number}</span>
                <span className="evidence-category">{item.eyebrow}</span>
              </div>
              <h3>{item.title}</h3>
              <p className="evidence-description">{item.description}</p>
              <EvidenceDiagram mode={item.mode} />
              <ul className="evidence-tags" aria-label="Tecnologías y competencias">
                {item.skills.map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
              <div className="evidence-card-bottom">
                <p>{item.notes}</p>
                <Link href={item.href} className="evidence-card-link">
                  {item.action} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
        <p className="evidence-disclosure">
          Transparencia: el caso 01 usa datos sintéticos y el caso 02 usa datos públicos del Banco
          Mundial. Ninguno se presenta como un resultado operacional de una empresa.
        </p>
      </div>
    </section>
  );
}
