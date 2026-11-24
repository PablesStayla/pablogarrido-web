"use client";

import { useFormStatus } from "react-dom";

const BASE_CLASS =
  "inline-flex min-h-11 items-center gap-2 text-sm transition-colors disabled:opacity-60";

const VARIANT_STYLES = {
  solid: "bg-ink px-5 py-2.5 text-bg hover:bg-accent",
  ghost: "border border-line px-4 py-2 text-muted hover:border-accent hover:text-accent",
} as const;

export function SubmitButton({
  children = "Guardar",
  variant = "solid",
  className = "",
}: {
  children?: React.ReactNode;
  variant?: "solid" | "ghost";
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`${BASE_CLASS} ${VARIANT_STYLES[variant]} ${className}`}
    >
      {pending ? "Guardando…" : children}
    </button>
  );
}
