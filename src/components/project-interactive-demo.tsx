"use client";

import dynamic from "next/dynamic";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { MiningObservation } from "@/lib/mining-wdi";

type SimTab = "flotacion" | "balance" | "pourbaix" | "planta";

const SIM_TABS: ReadonlyArray<{ id: SimTab; label: string }> = [
  { id: "flotacion", label: "01 · Cinética de flotación" },
  { id: "balance", label: "02 · Balance de masa" },
  { id: "pourbaix", label: "03 · Eh-pH de Pourbaix" },
  { id: "planta", label: "04 · Planta en vivo" },
];

function DemoLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-64 items-center justify-center border border-dashed border-line bg-bg/60 p-8 text-xs text-muted"
    >
      Cargando módulo interactivo…
    </div>
  );
}

const IndustrialAnalytics = dynamic(
  () => import("@/components/lab/industrial-analytics").then((mod) => mod.IndustrialAnalytics),
  { ssr: false, loading: DemoLoadingFallback },
);
const ChileMiningMap = dynamic(
  () => import("@/components/lab/chile-mining-map").then((mod) => mod.ChileMiningMap),
  { ssr: false, loading: DemoLoadingFallback },
);
const ChileMiningIndicators = dynamic(
  () => import("@/components/lab/chile-mining-indicators").then((mod) => mod.ChileMiningIndicators),
  { ssr: false, loading: DemoLoadingFallback },
);
const FlotationKinetics = dynamic(
  () => import("@/components/lab/flotation-kinetics").then((mod) => mod.FlotationKinetics),
  { ssr: false, loading: DemoLoadingFallback },
);
const MassBalance = dynamic(
  () => import("@/components/lab/mass-balance").then((mod) => mod.MassBalance),
  { ssr: false, loading: DemoLoadingFallback },
);
const Pourbaix = dynamic(() => import("@/components/lab/pourbaix").then((mod) => mod.Pourbaix), {
  ssr: false,
  loading: DemoLoadingFallback,
});
const LiveDashboard = dynamic(
  () => import("@/components/lab/live-dashboard").then((mod) => mod.LiveDashboard),
  { ssr: false, loading: DemoLoadingFallback },
);

function DemoFrame({
  eyebrow,
  title,
  badge,
  children,
}: {
  eyebrow: string;
  title: string;
  badge: string;
  children: ReactNode;
}) {
  return (
    <div className="border border-line bg-surface p-6 md:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <span className="text-[10px] font-semibold tracking-widest text-accent uppercase">
            {eyebrow}
          </span>
          <h3 className="mt-1 font-serif text-lg text-ink">{title}</h3>
        </div>
        <span className="border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
          {badge}
        </span>
      </div>
      {children}
    </div>
  );
}

function ActiveSimulator({ tab }: { tab: SimTab }) {
  if (tab === "balance") return <MassBalance />;
  if (tab === "pourbaix") return <Pourbaix />;
  if (tab === "planta") return <LiveDashboard />;
  return <FlotationKinetics />;
}

function nextTabId(current: SimTab, key: string): SimTab | null {
  const index = SIM_TABS.findIndex((tab) => tab.id === current);
  if (key === "ArrowRight") return SIM_TABS[(index + 1) % SIM_TABS.length].id;
  if (key === "ArrowLeft") return SIM_TABS[(index - 1 + SIM_TABS.length) % SIM_TABS.length].id;
  if (key === "Home") return SIM_TABS[0].id;
  if (key === "End") return SIM_TABS[SIM_TABS.length - 1].id;
  return null;
}

/**
 * Pestaña pedida por el hash de la URL (`#balance`, `#pourbaix`…). Los enlaces
 * profundos del asistente y de la documentación apuntan a estos anclajes.
 */
export function simTabFromHash(hash: string): SimTab | null {
  let id = hash.replace(/^#/, "");
  try {
    id = decodeURIComponent(id);
  } catch {
    // Hash mal codificado: se compara tal cual.
  }
  const normalized = id.trim().toLowerCase();
  return SIM_TABS.find((tab) => tab.id === normalized)?.id ?? null;
}

function MetallurgySuiteDemo() {
  const [activeTab, setActiveTab] = useState<SimTab>("flotacion");
  const suiteRef = useRef<HTMLDivElement>(null);

  // El hash solo existe en el cliente: se lee después de hidratar para no
  // romper el primer render del servidor, y se sigue en cada hashchange.
  useEffect(() => {
    function syncWithHash() {
      const fromHash = simTabFromHash(window.location.hash);
      if (!fromHash) return;
      setActiveTab(fromHash);
      suiteRef.current?.scrollIntoView({ block: "start" });
    }
    syncWithHash();
    window.addEventListener("hashchange", syncWithHash);
    return () => window.removeEventListener("hashchange", syncWithHash);
  }, []);

  function selectTab(target: SimTab) {
    setActiveTab(target);
    // URL compartible sin saltar de posición ni crear entradas de historial.
    window.history.replaceState(null, "", `#${target}`);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const target = nextTabId(activeTab, event.key);
    if (!target) return;
    event.preventDefault();
    selectTab(target);
    document.getElementById(`sim-tab-${target}`)?.focus();
  }

  return (
    <div ref={suiteRef} className="border border-line bg-surface p-6 md:p-8">
      <div className="mb-6 border-b border-line pb-4">
        <span className="text-[10px] font-semibold tracking-widest text-accent uppercase">
          Suite de Simuladores Interactivos
        </span>
        <h3 className="mt-1 font-serif text-xl text-ink">
          Modelación de Procesos y Fenómenos en el Navegador
        </h3>
        <div
          role="tablist"
          aria-label="Simuladores metalúrgicos interactivos"
          className="mt-4 flex flex-wrap gap-2"
        >
          {SIM_TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`sim-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`sim-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={handleTabKeyDown}
                className={`border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  selected
                    ? "border-accent bg-accent text-bg"
                    : "border-line bg-bg text-muted hover:border-accent hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
      <div
        id={`sim-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`sim-tab-${activeTab}`}
        className="mt-4"
      >
        <ActiveSimulator tab={activeTab} />
      </div>
    </div>
  );
}

const DEMO_RENDERERS: Record<string, (miningObservations: MiningObservation[]) => ReactNode> = {
  "analitica-procesos-industriales": () => (
    <DemoFrame
      eyebrow="Demostración interactiva en vivo"
      title="Dashboard de Procesamiento y Calidad de Datos"
      badge="Python · SQLite · React"
    >
      <IndustrialAnalytics />
    </DemoFrame>
  ),
  "cartografia-minera-sig": () => (
    <DemoFrame
      eyebrow="Visor geográfico interactivo"
      title="Mapa de Faenas de Cobre de Chile (SVG Autoalojado)"
      badge="QGIS · GeoJSON · d3-geo"
    >
      <ChileMiningMap />
    </DemoFrame>
  ),
  "mineria-datos-abiertos": (miningObservations) => (
    <DemoFrame
      eyebrow="Pipeline de datos en vivo"
      title="Exportaciones de Menas y Metales (% de Mercancías)"
      badge="API Banco Mundial · WDI"
    >
      <ChileMiningIndicators observations={miningObservations} />
    </DemoFrame>
  ),
  "simulacion-metalurgica-flotacion-pourbaix": () => <MetallurgySuiteDemo />,
};

export function ProjectInteractiveDemo({
  slug,
  miningObservations = [],
}: {
  slug: string;
  miningObservations?: MiningObservation[];
}) {
  const renderDemo = DEMO_RENDERERS[slug];
  return renderDemo ? renderDemo(miningObservations) : null;
}
