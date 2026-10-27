import type { Metadata } from "next";
import Link from "next/link";
import { ChileMiningIndicators } from "@/components/lab/chile-mining-indicators";
import {
  fetchChileMiningExports,
  WORLD_BANK_INDICATOR,
  WORLD_BANK_SOURCE,
} from "@/lib/mining-wdi";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Datos abiertos de minería",
  description:
    "Análisis reproducible de datos públicos sobre la participación de menas y metales en las exportaciones chilenas, con validación y modelo estadístico base.",
  alternates: { canonical: "/indicadores-mineros" },
};

export default async function MiningIndicatorsPage() {
  const data = await fetchChileMiningExports()
    .then((observations) => ({ observations, error: false }))
    .catch(() => ({ observations: [], error: true }));

  return (
    <div className="mx-auto max-w-5xl px-6 py-20 md:py-28">
      <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">
        Ingeniería y Datos · Caso 02
      </p>
      <h1 className="mt-4 max-w-4xl font-serif text-4xl tracking-tight md:text-6xl">
        Minería y datos abiertos<span className="text-accent">.</span>
      </h1>
      <p className="mt-6 max-w-3xl text-lg leading-8 text-muted">
        De una API pública a una serie histórica verificable: extracción, controles de calidad,
        visualización y evaluación retrospectiva de un modelo estadístico simple.
        El caso analiza exportaciones de <strong className="text-ink">menas y metales</strong>,
        no solamente cobre.
      </p>

      <div className="my-10 flex flex-wrap gap-3 text-xs">
        {["API pública", "Validación", "TypeScript", "Series temporales", "Backtesting"].map((tag) => (
          <span className="border border-line px-3 py-2 text-muted" key={tag}>{tag}</span>
        ))}
      </div>

      {data.error ? (
        <section aria-label="Fuente no disponible" className="border border-line bg-surface p-8">
          <h2 className="font-serif text-2xl">La fuente no está disponible temporalmente</h2>
          <p className="mt-3 text-sm leading-7 text-muted">
            No se pudieron recuperar datos actualizados del Banco Mundial. No sustituimos
            los registros reales por cifras inventadas. Puedes consultar la fuente original
            y volver a cargar esta página cuando esté disponible.
          </p>
          <a className="mt-5 inline-block text-accent underline" href={WORLD_BANK_SOURCE}
            target="_blank" rel="noopener noreferrer">Abrir la fuente oficial</a>
        </section>
      ) : (
        <ChileMiningIndicators observations={data.observations} />
      )}

      <section className="mt-12 border-t border-line pt-8">
        <h2 className="font-serif text-2xl">Fuente y limitaciones</h2>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-muted">
          Banco Mundial, World Development Indicators, indicador <code>{WORLD_BANK_INDICATOR}</code>.
          El indicador procede de datos UN Comtrade/WITS y mide el valor de exportaciones
          de menas y metales como porcentaje de exportaciones de mercancías. Se actualiza
          según las publicaciones de la fuente. Licencia de datos CC BY 4.0, con atribución.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
          La visualización utiliza datos externos reales, no representa experimentos
          propios ni inferencia causal. Una media móvil tiene valor como referencia,
          pero no equivale a un modelo de predicción industrial validado.
        </p>
        <div className="mt-6 flex flex-wrap gap-5 text-sm">
          <a className="text-link" href={WORLD_BANK_SOURCE} target="_blank" rel="noopener noreferrer">
            Consultar indicador oficial ↗
          </a>
          <Link className="text-link" href="/laboratorio#analitica">
            Ver caso 01 · Analítica industrial ↗
          </Link>
          <Link className="text-link" href="/proyectos">
            Volver al portafolio ↗
          </Link>
        </div>
      </section>
    </div>
  );
}
