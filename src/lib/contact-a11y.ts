/**
 * Accesibilidad del formulario de contacto: atributos ARIA por campo y a
 * dónde llevar el foco tras enviar. Puro, para probarlo sin DOM.
 */
import type { ContactState } from "@/lib/actions/contact";

export type ContactField = NonNullable<ContactState["field"]>;

export const CONTACT_ERROR_ID = "contacto-error";

/** `aria-invalid` y `aria-describedby` solo en el campo que falló. */
export function contactFieldA11y(
  invalidField: ContactState["field"],
  field: ContactField,
): { "aria-invalid"?: true; "aria-describedby"?: string } {
  if (invalidField !== field) return {};
  return { "aria-invalid": true, "aria-describedby": CONTACT_ERROR_ID };
}

export type ContactFocusTarget = "success" | "error" | ContactField | null;

/** Éxito → aviso de éxito; error de campo → ese campo; error general → aviso. */
export function contactFocusTarget(state: ContactState): ContactFocusTarget {
  if (state.ok) return "success";
  if (!state.error) return null;
  return state.field ?? "error";
}
