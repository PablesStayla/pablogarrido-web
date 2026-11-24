"use client";

import { useMemo, useState } from "react";
import { ActivityRow } from "@/components/cv-complementary-card";
import {
  COMPLEMENTARY_ACTIVITIES,
  COMPLEMENTARY_CATEGORIES,
  type ComplementaryCategory,
  filterComplementaryActivities,
} from "@/lib/cv-complementary";

const DEFAULT_OPEN_IDS = new Set(["asi-542332"]);

function CategoryFilterBar({
  active,
  onSelect,
}: {
  active: ComplementaryCategory | "all";
  onSelect: (category: ComplementaryCategory | "all") => void;
}) {
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: COMPLEMENTARY_ACTIVITIES.length };
    for (const item of COMPLEMENTARY_ACTIVITIES) {
      map[item.category] = (map[item.category] ?? 0) + 1;
    }
    return map;
  }, []);

  const tabs: { id: ComplementaryCategory | "all"; label: string }[] = [
    { id: "all", label: "Todas" },
    ...COMPLEMENTARY_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel })),
  ];

  return (
    <div
      role="tablist"
      aria-label="Filtrar actividades complementarias por categoría"
      className="flex flex-wrap items-center gap-2"
    >
      {tabs.map((tab) => {
        const isSelected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onSelect(tab.id)}
            className={`min-h-10 whitespace-nowrap shrink-0 border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              isSelected
                ? "border-ink bg-ink text-bg"
                : "border-line bg-bg text-muted hover:border-ink/40 hover:text-ink"
            }`}
          >
            {tab.label}
            <span className="ml-1.5 font-mono tabular-nums opacity-75">{counts[tab.id] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CvComplementarySection() {
  const [category, setCategory] = useState<ComplementaryCategory | "all">("all");
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(DEFAULT_OPEN_IDS));

  const visible = useMemo(
    () =>
      filterComplementaryActivities(COMPLEMENTARY_ACTIVITIES, {
        category,
        skillKind: "soft",
        skill: null,
      }),
    [category],
  );

  const allVisibleOpen = visible.length > 0 && visible.every((item) => openIds.has(item.id));

  function toggleItem(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setOpenIds((prev) => {
      const next = new Set(prev);
      for (const item of visible) {
        if (allVisibleOpen) next.delete(item.id);
        else next.add(item.id);
      }
      return next;
    });
  }

  return (
    <section
      id="complementarias"
      aria-labelledby="complementarias-heading"
      className="mt-14 scroll-mt-24 border-t border-line pt-12 print:mt-10 print:border-slate-300 print:pt-8"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-accent uppercase print:text-slate-900">
          Docencia y Liderazgo Universitario
        </p>
        <h2
          id="complementarias-heading"
          className="mt-2.5 font-serif text-3xl font-normal tracking-tight text-ink text-balance print:text-2xl print:text-black"
        >
          Actividades académicas y complementarias
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted print:text-slate-700">
          Ayudantías en 5 asignaturas de Ingeniería Metalúrgica (UdeC), gobernanza estudiantil,
          Seminario de Minería (SEMIN) y mentoría, con funciones, entregables e impacto técnico y
          transversal.
        </p>
      </div>

      <div
        className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5"
        data-print-hide
      >
        <CategoryFilterBar active={category} onSelect={setCategory} />
        <button
          type="button"
          onClick={toggleAllVisible}
          className="min-h-10 whitespace-nowrap shrink-0 text-xs font-medium text-muted underline underline-offset-4 transition-colors hover:text-ink"
        >
          {allVisibleOpen ? "Contraer todo" : "Expandir todo"}
        </button>
      </div>

      <div className="mt-2">
        {visible.map((item) => (
          <ActivityRow
            key={item.id}
            item={item}
            isOpen={openIds.has(item.id)}
            onToggle={() => toggleItem(item.id)}
          />
        ))}
      </div>
    </section>
  );
}
