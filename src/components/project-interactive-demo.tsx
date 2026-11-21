"use client";

import { useState } from "react";
import { ChileMiningIndicators } from "@/components/lab/chile-mining-indicators";
import { ChileMiningMap } from "@/components/lab/chile-mining-map";
import { FlotationKinetics } from "@/components/lab/flotation-kinetics";
import { IndustrialAnalytics } from "@/components/lab/industrial-analytics";
import { LiveDashboard } from "@/components/lab/live-dashboard";
import { MassBalance } from "@/components/lab/mass-balance";
import { Pourbaix } from "@/components/lab/pourbaix";
import type { MiningObservation } from "@/lib/mining-wdi";

type SimTab = "flotacion" | "balance" | "pourbaix" | "planta";

export function ProjectInteractiveDemo({
  slug,
  miningObservations = [],
}: {
  slug: string;
  miningObservations?: MiningObservation[];
}) {
  const [activeSimTab, setActiveSimTab] = useState<SimTab>("flotacion");

  if (slug === "analitica-procesos-industriales") {
    return (
      <div className="border border-line bg-surface p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
          <div>
            <span className="text-[10px] font-semibold tracking-widest text-accent uppercase">
              Demostración interactiva en vivo
            </span>
            <h3 className="mt-1 font-serif text-lg text-ink">
              Dashboard de Procesamiento y Calidad de Datos
            </h3>
          </div>
          <span className="border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            Python · SQLite · React
          </span>
        </div>
        <IndustrialAnalytics />
      </div>
    );
  }

  if (slug === "cartografia-minera-sig") {
    return (
      <div className="border border-line bg-surface p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
          <div>
            <span className="text-[10px] font-semibold tracking-widest text-accent uppercase">
              Visor geográfico interactivo
            </span>
            <h3 className="mt-1 font-serif text-lg text-ink">
              Mapa de Faenas de Cobre de Chile (SVG Autoalojado)
            </h3>
          </div>
          <span className="border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            QGIS · GeoJSON · d3-geo
          </span>
        </div>
        <ChileMiningMap />
      </div>
    );
  }

  if (slug === "mineria-datos-abiertos") {
    return (
      <div className="border border-line bg-surface p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
          <div>
            <span className="text-[10px] font-semibold tracking-widest text-accent uppercase">
              Pipeline de datos en vivo
            </span>
            <h3 className="mt-1 font-serif text-lg text-ink">
              Exportaciones de Menas y Metales (% de Mercancías)
            </h3>
          </div>
          <span className="border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            API Banco Mundial · WDI
          </span>
        </div>
        <ChileMiningIndicators observations={miningObservations} />
      </div>
    );
  }

  if (slug === "simulacion-metalurgica-flotacion-pourbaix") {
    const tabs: Array<{ id: SimTab; label: string; desc: string }> = [
      {
        id: "flotacion",
        label: "01 · Cinética de flotación",
        desc: "Modelo R(t) = R∞·(1 − e^(−kt))",
      },
      {
        id: "balance",
        label: "02 · Balance de masa",
        desc: "Fórmula de dos productos y diagrama Sankey",
      },
      {
        id: "pourbaix",
        label: "03 · Eh-pH de Pourbaix",
        desc: "Fronteras de Nernst Cu-H₂O (25 °C)",
      },
      {
        id: "planta",
        label: "04 · Planta en vivo",
        desc: "Instrumentación con reversión a la media",
      },
    ];

    return (
      <div className="border border-line bg-surface p-6 md:p-8">
        <div className="mb-6 border-b border-line pb-4">
          <span className="text-[10px] font-semibold tracking-widest text-accent uppercase">
            Suite de Simuladores Interactivos
          </span>
          <h3 className="mt-1 font-serif text-xl text-ink">
            Modelación de Procesos y Fenómenos en el Navegador
          </h3>
          <div className="mt-4 flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSimTab(tab.id)}
                className={`border px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeSimTab === tab.id
                    ? "border-accent bg-accent text-bg"
                    : "border-line bg-bg text-muted hover:border-accent hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          {activeSimTab === "flotacion" && <FlotationKinetics />}
          {activeSimTab === "balance" && <MassBalance />}
          {activeSimTab === "pourbaix" && <Pourbaix />}
          {activeSimTab === "planta" && <LiveDashboard />}
        </div>
      </div>
    );
  }

  return null;
}
