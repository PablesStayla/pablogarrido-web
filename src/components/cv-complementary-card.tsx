"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { type ComplementaryActivity, categoryLabel } from "@/lib/cv-complementary";

function ActivityBulletList({
  title,
  items,
  marker,
  accentTitle,
}: {
  title: string;
  items: string[];
  marker: string;
  accentTitle?: boolean;
}) {
  return (
    <div>
      <h5
        className={`text-xs font-semibold ${
          accentTitle ? "text-accent print:text-slate-900" : "text-ink print:text-black"
        }`}
      >
        {title}
      </h5>
      <ul
        className={`mt-2 space-y-1.5 text-sm leading-relaxed ${
          accentTitle ? "text-ink print:text-black" : "text-muted print:text-slate-700"
        }`}
      >
        {items.map((text) => (
          <li key={text} className="flex items-start gap-2.5">
            <span aria-hidden="true" className="font-semibold text-accent print:text-slate-700">
              {marker}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ActivityDetailBody({ item }: { item: ComplementaryActivity }) {
  return (
    <div className="mt-4 space-y-5 border-t border-line/60 pt-4 print:border-slate-200">
      <div className="grid gap-6 md:grid-cols-2">
        <ActivityBulletList title="Funciones" items={item.functions} marker="—" />
        <ActivityBulletList
          title="Logros verificables"
          items={item.achievements}
          marker="✓"
          accentTitle
        />
      </div>

      <div className="grid gap-4 border-t border-line/50 pt-4 text-xs md:grid-cols-2 print:border-slate-200">
        <div>
          <span className="font-semibold text-ink print:text-black">Habilidades técnicas: </span>
          <span className="text-muted print:text-slate-700">
            {item.technicalSkills.join(", ")}.
          </span>
        </div>
        <div>
          <span className="font-semibold text-ink print:text-black">Habilidades blandas: </span>
          <span className="text-muted print:text-slate-700">{item.softSkills.join(", ")}.</span>
        </div>
      </div>

      {item.backing ? (
        <p className="text-xs text-muted print:text-slate-600">{item.backing}</p>
      ) : null}
    </div>
  );
}

function ActivityMetaLine({ item }: { item: ComplementaryActivity }) {
  const metaParts = [
    categoryLabel(item.category),
    item.period,
    ...(item.courseCode ? [item.courseCode] : []),
    item.scopeMetric,
  ];
  return (
    <p className="font-mono text-xs text-muted print:text-slate-600">
      {metaParts.map((part) => (
        <span key={part} className="block">
          {part}
        </span>
      ))}
    </p>
  );
}

function ActivityToggleButton({
  role,
  isOpen,
  onToggle,
}: {
  role: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const Icon = isOpen ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      aria-label={`${isOpen ? "Ocultar" : "Ver"} detalle de ${role}`}
      data-print-hide
      className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-1.5 border border-line px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span>{isOpen ? "Ocultar" : "Ver detalle"}</span>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}

export function ActivityRow({
  item,
  isOpen,
  onToggle,
}: {
  item: ComplementaryActivity;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <article className="border-b border-line py-6 first:pt-2 print:break-inside-avoid print:border-slate-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <ActivityMetaLine item={item} />
          <h4 className="mt-1.5 font-serif text-lg font-normal leading-snug text-ink print:text-black">
            {item.role}
          </h4>
          <p className="mt-0.5 text-sm text-accent print:text-slate-800">{item.organization}</p>
          {!isOpen ? (
            <p className="mt-2 text-sm leading-relaxed text-muted print:hidden">
              {item.achievements[0]}
            </p>
          ) : null}
        </div>
        <div className="self-start">
          <ActivityToggleButton role={item.role} isOpen={isOpen} onToggle={onToggle} />
        </div>
      </div>

      <div className={isOpen ? "block" : "hidden print:block"}>
        <ActivityDetailBody item={item} />
      </div>
    </article>
  );
}
