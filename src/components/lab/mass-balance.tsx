"use client";

import { useState } from "react";
import { massPull, twoProductRecovery } from "@/lib/lab";

/**
 * Calculadora de balance de masa (fórmula de dos productos).
 * Recuperación R = c·(f − t) / [f·(c − t)] · 100
 * Incluye un mini-diagrama de flujo (Sankey) en SVG.
 * La matemática vive en src/lib/lab.ts (probada con Vitest).
 */

const INPUT_CLASS =
  "w-full border border-line bg-bg px-3 py-2 text-sm tabular-nums transition-colors focus:border-accent";

function GradeField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="text-sm">
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className={INPUT_CLASS}
        />
        <span className="text-xs text-muted">% Cu</span>
      </div>
    </div>
  );
}

/** Geometría del diagrama: anchos proporcionales a la masa y posiciones fijas del lienzo. */
function sankeyGeometry(pull: number) {
  const feedW = 44;
  const concW = Math.max((feedW * pull) / 100, 4);
  return {
    feedW,
    concW,
    tailW: Math.max(feedW - concW, 4),
    yFeed: 150,
    yConc: 62,
    yTail: 238,
    x0: 128,
    x1: 330,
    x2: 520,
  };
}

type SankeyGeometry = ReturnType<typeof sankeyGeometry>;

function SankeyFlows({ g }: { g: SankeyGeometry }) {
  const { feedW, concW, tailW, yFeed, yConc, yTail, x0, x1, x2 } = g;
  return (
    <>
      <line
        x1={x0}
        y1={yFeed}
        x2={x1}
        y2={yFeed}
        stroke="var(--color-muted)"
        strokeWidth={feedW}
        opacity="0.55"
      />
      <path
        d={`M ${x1} ${yFeed} C ${x1 + 90} ${yFeed}, ${x2 - 90} ${yConc}, ${x2} ${yConc}`}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={concW}
        opacity="0.85"
      />
      <path
        d={`M ${x1} ${yFeed} C ${x1 + 90} ${yFeed}, ${x2 - 90} ${yTail}, ${x2} ${yTail}`}
        fill="none"
        stroke="var(--color-muted)"
        strokeWidth={tailW}
        opacity="0.35"
      />
      <rect
        x={x1 - 10}
        y={yFeed - 56}
        width="20"
        height="112"
        fill="var(--color-surface)"
        stroke="var(--color-line)"
      />
      <text
        x={x1}
        y={yFeed + 4}
        fontSize="10"
        textAnchor="middle"
        fill="var(--color-muted)"
        transform={`rotate(-90 ${x1} ${yFeed + 4})`}
      >
        CIRCUITO
      </text>
    </>
  );
}

type SankeyLabelsProps = {
  g: SankeyGeometry;
  feed: number;
  conc: number;
  tail: number;
  pullText: string;
  tailText: string;
};

function SankeyLabels({ g, feed, conc, tail, pullText, tailText }: SankeyLabelsProps) {
  const { feedW, concW, tailW, yFeed, yConc, yTail, x0, x2 } = g;
  return (
    <>
      <text x={x0 - 8} y={yFeed - feedW / 2 - 10} fontSize="12" textAnchor="end" fontWeight="600">
        Alimentación
      </text>
      <text
        x={x0 - 8}
        y={yFeed - feedW / 2 + 6}
        fontSize="11"
        textAnchor="end"
        fill="var(--color-muted)"
      >
        100 % masa · {feed.toFixed(2)} % Cu
      </text>
      <text x={x2 + 8} y={yConc - concW / 2 - 10} fontSize="12" fontWeight="600">
        Concentrado
      </text>
      <text x={x2 + 8} y={yConc - concW / 2 + 6} fontSize="11" fill="var(--color-muted)">
        {pullText} % masa · {conc.toFixed(2)} % Cu
      </text>
      <text x={x2 + 8} y={yTail - tailW / 2 - 10} fontSize="12" fontWeight="600">
        Relave
      </text>
      <text x={x2 + 8} y={yTail - tailW / 2 + 6} fontSize="11" fill="var(--color-muted)">
        {tailText} % masa · {tail.toFixed(2)} % Cu
      </text>
    </>
  );
}

function MassBalanceSankey({
  feed,
  conc,
  tail,
  pull,
  recovery,
}: {
  feed: number;
  conc: number;
  tail: number;
  pull: number;
  recovery: number;
}) {
  const g = sankeyGeometry(pull);
  const pullText = pull.toFixed(1);
  const tailText = (100 - pull).toFixed(1);

  return (
    <svg
      viewBox="0 0 640 300"
      role="img"
      aria-label={`Diagrama de flujo de masa: recuperación ${recovery.toFixed(1)} %, concentrado ${pullText} % de masa y relave ${tailText} %`}
      className="w-full text-ink"
    >
      <SankeyFlows g={g} />
      <SankeyLabels
        g={g}
        feed={feed}
        conc={conc}
        tail={tail}
        pullText={pullText}
        tailText={tailText}
      />
    </svg>
  );
}

function MassBalanceSummary({ recovery, pull }: { recovery: number; pull: number }) {
  return (
    <div aria-live="polite" className="grid grid-cols-2 gap-px border-t border-line bg-line">
      <div className="bg-bg p-4 text-center">
        <p className="font-serif text-3xl text-accent tabular-nums">{recovery.toFixed(1)} %</p>
        <p className="mt-1 text-xs text-muted">Recuperación R = c(f−t) / f(c−t)</p>
      </div>
      <div className="bg-bg p-4 text-center">
        <p className="font-serif text-3xl text-accent tabular-nums">{pull.toFixed(1)} %</p>
        <p className="mt-1 text-xs text-muted">Extracción de masa (mass pull)</p>
      </div>
    </div>
  );
}

export function MassBalance() {
  const [feed, setFeed] = useState(0.8);
  const [conc, setConc] = useState(28);
  const [tail, setTail] = useState(0.12);

  const recovery = twoProductRecovery(feed, conc, tail);
  const pull = massPull(feed, conc, tail);
  const valid = recovery !== null && pull !== null;

  return (
    <div className="border border-line bg-bg">
      <div className="grid gap-6 border-b border-line p-6 sm:grid-cols-3">
        <GradeField id="mb-feed" label="Ley alimentación f" value={feed} onChange={setFeed} />
        <GradeField id="mb-conc" label="Ley concentrado c" value={conc} onChange={setConc} />
        <GradeField id="mb-tail" label="Ley relave t" value={tail} onChange={setTail} />
      </div>

      <div className="p-4 sm:p-6">
        {valid ? (
          <MassBalanceSankey feed={feed} conc={conc} tail={tail} pull={pull} recovery={recovery} />
        ) : (
          <p
            role="alert"
            className="border border-accent/40 bg-accent/5 px-4 py-3 text-sm text-accent"
          >
            Las leyes deben cumplir c &gt; f &gt; t (concentrado más rico que la alimentación y esta
            más rica que el relave).
          </p>
        )}
      </div>

      {valid ? <MassBalanceSummary recovery={recovery} pull={pull} /> : null}
    </div>
  );
}
