"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useId, useState, useTransition } from "react";
import {
  type AnalyticsDateValidation,
  validateAnalyticsDateRange,
} from "@/lib/analytics/date-range";

export interface AnalyticsDateRangePickerProps {
  /** Fecha inicial inclusiva (YYYY-MM-DD, America/Santiago). */
  initialFrom: string;
  /** Fecha final inclusiva (YYYY-MM-DD, America/Santiago). */
  initialTo: string;
  /** Límite superior sugerido para los selectores de fecha (hoy en Chile). */
  maxDate: string;
  /** Indica si la vista actual corresponde a un rango distinto al predeterminado. */
  isCustom: boolean;
}

function formatDayCount(days: number): string {
  return days === 1 ? "1 día" : `${days} días`;
}

function DateInputField({
  id,
  name,
  label,
  value,
  min,
  max,
  invalid,
  onChange,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  min?: string;
  max?: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[11px] tracking-wide text-muted uppercase">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        className="min-h-9 border border-line bg-bg px-2.5 py-1.5 text-xs text-ink tabular-nums focus:border-accent focus:outline-none"
      />
    </div>
  );
}

function PickerStatus({
  validation,
  errorId,
}: {
  validation: AnalyticsDateValidation;
  errorId: string;
}) {
  if (validation.ok) {
    return (
      <p className="text-[11px] text-muted tabular-nums">
        Ventana seleccionada: {formatDayCount(validation.days)}
      </p>
    );
  }
  return (
    <p id={errorId} role="alert" className="text-[11px] text-accent">
      {validation.message}
    </p>
  );
}

function PickerActions({
  canSubmit,
  isPending,
  isCustom,
  onReset,
}: {
  canSubmit: boolean;
  isPending: boolean;
  isCustom: boolean;
  onReset: () => void;
}) {
  return (
    <>
      <button
        type="submit"
        disabled={!canSubmit}
        className="min-h-9 border border-ink bg-ink px-3.5 py-1.5 text-xs font-medium text-bg transition-colors hover:border-accent hover:bg-accent disabled:cursor-not-allowed disabled:opacity-45"
      >
        {isPending ? "Aplicando…" : "Aplicar"}
      </button>
      {isCustom ? (
        <button
          type="button"
          onClick={onReset}
          disabled={isPending}
          className="min-h-9 border border-line bg-bg px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-45"
        >
          Últimos 30 días
        </button>
      ) : null}
    </>
  );
}

function isRangeDirty(from: string, to: string, initialFrom: string, initialTo: string): boolean {
  return from !== initialFrom || to !== initialTo;
}

/**
 * Selector interactivo de rango de fechas personalizado para la analítica del panel.
 * Permite elegir cualquier ventana de hasta 366 días y navega vía parámetros `from`/`to`.
 */
export function AnalyticsDateRangePicker({
  initialFrom,
  initialTo,
  maxDate,
  isCustom,
}: AnalyticsDateRangePickerProps) {
  const router = useRouter();
  const fromId = useId();
  const toId = useId();
  const errorId = useId();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setFrom(initialFrom);
    setTo(initialTo);
  }, [initialFrom, initialTo]);

  const validation = validateAnalyticsDateRange(from, to);
  const dirty = isRangeDirty(from, to, initialFrom, initialTo);
  const canSubmit = validation.ok && dirty && !isPending;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validation.ok) return;
    const params = new URLSearchParams({ from: validation.from, to: validation.to });
    startTransition(() => router.push(`/admin/analitica?${params.toString()}`));
  }

  function handleReset() {
    startTransition(() => router.push("/admin/analitica"));
  }

  const fromMax = to || maxDate;

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Seleccionar rango de fechas de analítica"
      aria-describedby={validation.ok ? undefined : errorId}
      noValidate
      className="flex flex-col items-start gap-2 sm:items-end"
    >
      <div className="flex flex-wrap items-end gap-2">
        <DateInputField
          id={fromId}
          name="from"
          label="Desde"
          value={from}
          max={fromMax}
          invalid={!validation.ok}
          onChange={setFrom}
        />
        <DateInputField
          id={toId}
          name="to"
          label="Hasta"
          value={to}
          min={from}
          max={maxDate}
          invalid={!validation.ok}
          onChange={setTo}
        />
        <PickerActions
          canSubmit={canSubmit}
          isPending={isPending}
          isCustom={isCustom}
          onReset={handleReset}
        />
      </div>
      <PickerStatus validation={validation} errorId={errorId} />
    </form>
  );
}
