import type { AssistantObservability } from "@/lib/analytics/report";

const formatNum = (value: number) =>
  new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(value);

function buildCards(data: AssistantObservability) {
  const rateLabel = data.helpfulRate === null ? "—" : `${formatNum(data.helpfulRate)} %`;
  return [
    {
      title: "Tasa de utilidad",
      value: rateLabel,
      detail: `${formatNum(data.helpful)} útiles · ${formatNum(data.unhelpful)} no útiles`,
    },
    {
      title: "Valoraciones recibidas",
      value: formatNum(data.totalFeedback),
      detail: "Votos anónimos 👍 / 👎 en respuestas del asistente.",
    },
    {
      title: "Consultas sin cobertura",
      value: formatNum(data.fallbacks),
      detail: "Respuestas de respaldo local que derivaron al contacto.",
    },
  ];
}

function FallbackPages({ rows }: { rows: AssistantObservability["topFallbackPages"] }) {
  return rows.length > 0 ? (
    <div className="mt-5">
      <h3 className="text-xs font-medium text-ink">
        Rutas con mayor número de consultas sin cobertura
      </h3>
      <table className="mt-2 w-full text-left text-xs">
        <caption className="sr-only">
          Rutas del sitio con consultas sin cobertura en el asistente
        </caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Ruta</th>
            <th scope="col">Consultas sin cobertura</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-line">
              <th scope="row" className="py-2 pr-3 font-mono text-[11px] font-normal">
                {row.label}
              </th>
              <td className="w-16 py-2 text-right tabular-nums">{formatNum(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="mt-4 text-xs text-muted">
      Sin consultas de respaldo registradas en este período.
    </p>
  );
}

/** Panel de observabilidad del asistente IA (sin PII ni texto de preguntas). */
export function AssistantObservabilityPanel({ data }: { data: AssistantObservability }) {
  const cards = buildCards(data);

  return (
    <section className="mt-6 border border-line bg-bg p-5">
      <h2 className="font-serif text-xl">Asistente IA</h2>
      <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted">
        Métricas agregadas y anónimas del asistente del portafolio: solo valoraciones y rutas donde
        faltó cobertura, nunca texto de preguntas ni datos personales.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.title} className="border border-line p-4">
            <h3 className="text-xs text-muted">{card.title}</h3>
            <p className="mt-2 font-serif text-2xl text-accent tabular-nums">{card.value}</p>
            <p className="mt-1 text-[10px] text-muted">{card.detail}</p>
          </div>
        ))}
      </div>
      <FallbackPages rows={data.topFallbackPages} />
    </section>
  );
}
