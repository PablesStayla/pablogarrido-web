import { type ReactNode, useId } from "react";
import { AiImproveButton } from "@/components/admin/ai-improve-button";
import { FormField, fieldControlClass } from "@/components/admin/form-field";

/**
 * Piezas de UI compartidas del panel de administración.
 * Componentes de servidor (sin estado) + clases reutilizables.
 */
export const inputClass = fieldControlClass;

export { FormField };

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-serif text-3xl tracking-tight">{title}</h1>
        {description ? <p className="mt-2 max-w-xl text-sm text-muted">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Field({
  label,
  name,
  defaultValue,
  type = "text",
  placeholder,
  required,
  step,
  min,
  hint,
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  type?: string;
  placeholder?: string;
  required?: boolean;
  step?: string;
  min?: string;
  hint?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <FormField.Root>
      <FormField.Label htmlFor={id}>{label}</FormField.Label>
      <FormField.Input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        step={step}
        min={min}
        aria-describedby={hintId}
      />
      {hint ? <FormField.Hint id={hintId}>{hint}</FormField.Hint> : null}
    </FormField.Root>
  );
}

export function TextArea({
  label,
  name,
  defaultValue,
  rows = 3,
  placeholder,
  hint,
  ai,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  rows?: number;
  placeholder?: string;
  hint?: string;
  /** Muestra «Mejorar con IA» bajo el campo (solo propone; no guarda). */
  ai?: boolean;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <FormField.Root>
      <FormField.Label htmlFor={id}>{label}</FormField.Label>
      <FormField.TextArea
        id={id}
        name={name}
        defaultValue={defaultValue}
        rows={rows}
        placeholder={placeholder}
        aria-describedby={hintId}
      />
      {hint ? <FormField.Hint id={hintId}>{hint}</FormField.Hint> : null}
      {ai ? <AiImproveButton name={name} label={label} /> : null}
    </FormField.Root>
  );
}

export function Checkbox({
  label,
  name,
  defaultChecked,
}: {
  label: string;
  name: string;
  defaultChecked?: boolean;
}) {
  return <FormField.Checkbox label={label} name={name} defaultChecked={defaultChecked} />;
}

const ERROR_MESSAGES: Record<string, string> = {
  required: "Faltan campos obligatorios.",
  "password-short": "La nueva contraseña debe tener al menos 8 caracteres.",
  "password-wrong": "La contraseña actual no coincide.",
  invalid: "Datos inválidos. Revisa el formulario.",
  "missing-id": "Identificador no encontrado.",
  "mp-disabled": "Mercado Pago no está configurado.",
  "payment-not-found": "No se encontró un pago de Mercado Pago para esta compra.",
  "retry-failed": "El pago no coincide con la compra o no se pudo aplicar.",
  "llm-disabled": "Configura LLM_API_KEY en el servidor antes de reindexar el asistente.",
  "reindex-failed": "No se pudo completar la reingesta del corpus RAG.",
};

export function errorText(code?: string): string | undefined {
  return code ? ERROR_MESSAGES[code] : undefined;
}
