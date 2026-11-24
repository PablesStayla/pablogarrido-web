"use client";

import { useState } from "react";
import { Icon, icons } from "@/components/icons";
import type { IntegrationStatus } from "@/lib/data/system";

type IntegrationFilter = "all" | "active" | "pending";

function filterIntegrations(
  items: IntegrationStatus[],
  filter: IntegrationFilter,
): IntegrationStatus[] {
  if (filter === "active") return items.filter((item) => item.configured);
  if (filter === "pending") return items.filter((item) => !item.configured);
  return items;
}

function IntegrationRow({ item }: { item: IntegrationStatus }) {
  const active = item.configured;
  return (
    <div className="flex flex-col justify-between gap-3 border border-line bg-bg p-4 sm:flex-row sm:items-center">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{item.label}</p>
        <p className="mt-1 text-xs text-muted">{item.detail}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2.5 text-xs">
        <Icon
          path={active ? icons.check : icons.clock}
          className={`size-4 ${active ? "text-accent" : "text-muted"}`}
        />
        <span className={active ? "font-medium text-accent" : "text-muted"}>
          {active ? "Operativa" : "Pendiente"}
        </span>
      </div>
    </div>
  );
}

function IntegrationFilterTabs({
  tabs,
  filter,
  onSelect,
}: {
  tabs: Array<{ id: IntegrationFilter; label: string }>;
  filter: IntegrationFilter;
  onSelect: (next: IntegrationFilter) => void;
}) {
  return (
    <fieldset
      className="inline-flex border border-line bg-surface p-0.5"
      aria-label="Filtrar integraciones por estado"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={filter === tab.id}
          onClick={() => onSelect(tab.id)}
          className={`min-h-9 px-3 text-xs whitespace-nowrap tabular-nums transition-colors ${
            filter === tab.id ? "bg-bg font-medium text-ink shadow-xs" : "text-muted hover:text-ink"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </fieldset>
  );
}

/** Lista interactiva de salud de integraciones compartida con el Centro del sistema. */
export function ServiceIntegrationsPanel({ items }: { items: IntegrationStatus[] }) {
  const [filter, setFilter] = useState<IntegrationFilter>("all");
  const activeCount = items.filter((item) => item.configured).length;
  const visible = filterIntegrations(items, filter);
  const tabs: Array<{ id: IntegrationFilter; label: string }> = [
    { id: "all", label: `Todas (${items.length})` },
    { id: "active", label: `Operativas (${activeCount})` },
    { id: "pending", label: `Pendientes (${items.length - activeCount})` },
  ];

  return (
    <section className="mb-10" aria-labelledby="service-integrations-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="service-integrations-title" className="font-serif text-xl">
            Estado de integraciones
          </h2>
          <p className="mt-0.5 text-xs text-muted tabular-nums">
            {activeCount} de {items.length} integraciones activas en este entorno.
          </p>
        </div>
        <IntegrationFilterTabs tabs={tabs} filter={filter} onSelect={setFilter} />
      </div>

      {visible.length === 0 ? (
        <p className="border border-line bg-bg p-5 text-sm text-muted">
          No hay integraciones en este estado.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visible.map((item) => (
            <IntegrationRow key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}
