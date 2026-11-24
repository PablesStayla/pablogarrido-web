"use client";

import { useMemo, useState } from "react";
import { flotationRecovery, timeToFraction } from "@/lib/lab";

/**
 * Simulador de cinética de flotación (modelo de primer orden).
 * R(t) = R∞ · (1 − e^(−k·t))
 * Gráfico SVG construido a mano, sin librerías.
 * La matemática vive en src/lib/lab.ts (probada con Vitest).
 */

const W = 640;
const H = 320;
const M = { top: 24, right: 24, bottom: 40, left: 52 };
const T_MAX = 20; // minutos

function xCoord(t: number): number {
  return M.left + (t / T_MAX) * (W - M.left - M.right);
}

function yCoord(r: number): number {
  return H - M.bottom - (r / 100) * (H - M.top - M.bottom);
}

function buildCurveGeometry(rInf: number, k: number): { path: string; area: string } {
  const parts: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * T_MAX;
    const r = flotationRecovery(t, rInf, k);
    parts.push(`${i === 0 ? "M" : "L"}${xCoord(t).toFixed(1)},${yCoord(r).toFixed(1)}`);
  }
  const path = parts.join(" ");
  const area = `${path} L${xCoord(T_MAX).toFixed(1)},${yCoord(0).toFixed(1)} L${xCoord(0).toFixed(1)},${yCoord(0).toFixed(1)} Z`;
  return { path, area };
}

function FlotationControls({
  rInf,
  k,
  onRInfChange,
  onKChange,
}: {
  rInf: number;
  k: number;
  onRInfChange: (value: number) => void;
  onKChange: (value: number) => void;
}) {
  return (
    <div className="grid gap-6 border-b border-line p-6 sm:grid-cols-2">
      <div>
        <label htmlFor="flotation-rinf" className="flex items-baseline justify-between text-sm">
          <span className="font-medium">Recuperación máxima R∞</span>
          <span className="font-serif text-accent tabular-nums">{rInf.toFixed(0)} %</span>
        </label>
        <input
          id="flotation-rinf"
          type="range"
          min={40}
          max={98}
          step={1}
          value={rInf}
          aria-valuetext={`${rInf.toFixed(0)} por ciento`}
          onChange={(event) => onRInfChange(Number(event.target.value))}
          className="mt-3 w-full accent-accent"
        />
      </div>
      <div>
        <label htmlFor="flotation-k" className="flex items-baseline justify-between text-sm">
          <span className="font-medium">Constante de velocidad k</span>
          <span className="font-serif text-accent tabular-nums">{k.toFixed(2)} min⁻¹</span>
        </label>
        <input
          id="flotation-k"
          type="range"
          min={0.1}
          max={3}
          step={0.05}
          value={k}
          aria-valuetext={`${k.toFixed(2)} por minuto`}
          onChange={(event) => onKChange(Number(event.target.value))}
          className="mt-3 w-full accent-accent"
        />
      </div>
    </div>
  );
}

function FlotationAxes() {
  const yCenter = M.top + (H - M.top - M.bottom) / 2;
  return (
    <>
      {[0, 25, 50, 75, 100].map((r) => (
        <g key={r}>
          <line
            x1={xCoord(0)}
            y1={yCoord(r)}
            x2={xCoord(T_MAX)}
            y2={yCoord(r)}
            stroke="var(--color-line)"
            strokeWidth="1"
          />
          <text
            x={xCoord(0) - 8}
            y={yCoord(r) + 4}
            textAnchor="end"
            fontSize="11"
            fill="var(--color-muted)"
          >
            {r}
          </text>
        </g>
      ))}
      {[0, 5, 10, 15, 20].map((t) => (
        <text
          key={t}
          x={xCoord(t)}
          y={H - M.bottom + 20}
          textAnchor="middle"
          fontSize="11"
          fill="var(--color-muted)"
        >
          {t}
        </text>
      ))}
      <text
        x={(W - M.left - M.right) / 2 + M.left}
        y={H - 4}
        textAnchor="middle"
        fontSize="11"
        fill="var(--color-muted)"
      >
        tiempo de flotación (min)
      </text>
      <text
        x={14}
        y={yCenter}
        fontSize="11"
        fill="var(--color-muted)"
        transform={`rotate(-90 14 ${yCenter})`}
        textAnchor="middle"
      >
        recuperación (%)
      </text>
    </>
  );
}

function FlotationChart({
  rInf,
  k,
  r10,
  path,
  area,
}: {
  rInf: number;
  k: number;
  r10: number;
  path: string;
  area: string;
}) {
  return (
    <div className="p-4 sm:p-6">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Curva de cinética de flotación: R infinito ${rInf.toFixed(0)} %, k ${k.toFixed(2)} min⁻¹, recuperación a 10 min ${r10.toFixed(1)} %`}
        className="w-full text-ink"
      >
        <FlotationAxes />
        <path d={area} fill="var(--color-accent)" opacity="0.08" />
        <line
          x1={xCoord(0)}
          y1={yCoord(rInf)}
          x2={xCoord(T_MAX)}
          y2={yCoord(rInf)}
          stroke="var(--color-muted)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <text
          x={xCoord(T_MAX) - 4}
          y={yCoord(rInf) - 6}
          textAnchor="end"
          fontSize="11"
          fill="var(--color-muted)"
        >
          R∞ = {rInf.toFixed(0)} %
        </text>
        <line
          x1={xCoord(10)}
          y1={yCoord(r10)}
          x2={xCoord(10)}
          y2={yCoord(0)}
          stroke="var(--color-line)"
          strokeDasharray="3 3"
        />
        <circle cx={xCoord(10)} cy={yCoord(r10)} r="4" fill="var(--color-accent)" />
        <text x={xCoord(10) + 8} y={yCoord(r10) - 8} fontSize="11" fill="var(--color-accent)">
          R(10) = {r10.toFixed(1)} %
        </text>
        <path
          d={path}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function FlotationReadouts({ r10, t90, k }: { r10: number; t90: number; k: number }) {
  const t90Label = Math.min(t90, T_MAX) >= T_MAX ? "> 20" : t90.toFixed(1);
  const fraction10 = ((1 - Math.exp(-k * 10)) * 100).toFixed(0);
  return (
    <div
      aria-live="polite"
      className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-3"
    >
      <div className="bg-bg p-4 text-center">
        <p className="font-serif text-2xl text-accent tabular-nums">{r10.toFixed(1)} %</p>
        <p className="mt-1 text-xs text-muted">Recuperación a 10 min</p>
      </div>
      <div className="bg-bg p-4 text-center">
        <p className="font-serif text-2xl text-accent tabular-nums">{t90Label} min</p>
        <p className="mt-1 text-xs text-muted">Tiempo hasta 90 % de R∞</p>
      </div>
      <div className="hidden bg-bg p-4 text-center sm:block">
        <p className="font-serif text-2xl text-accent tabular-nums">{fraction10} %</p>
        <p className="mt-1 text-xs text-muted">% de R∞ alcanzado a 10 min</p>
      </div>
    </div>
  );
}

export function FlotationKinetics() {
  const [rInf, setRInf] = useState(92);
  const [k, setK] = useState(1.2);
  const geometry = useMemo(() => buildCurveGeometry(rInf, k), [rInf, k]);
  const r10 = flotationRecovery(10, rInf, k);
  const t90 = timeToFraction(0.9, k);

  return (
    <div className="border border-line bg-bg">
      <FlotationControls rInf={rInf} k={k} onRInfChange={setRInf} onKChange={setK} />
      <FlotationChart rInf={rInf} k={k} r10={r10} path={geometry.path} area={geometry.area} />
      <FlotationReadouts r10={r10} t90={t90} k={k} />
    </div>
  );
}
