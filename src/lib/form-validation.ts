import { z } from "zod";
import { contactSchema, loginSchema } from "./validation";

export type ContactField = "name" | "email" | "body";
export type ContactValues = Record<ContactField, string>;
export type ContactErrors = Partial<Record<ContactField, string>>;

export const CONTACT_FIELD_ORDER: readonly ContactField[] = ["name", "email", "body"];

export type LoginField = "email" | "password" | "totp";
export type LoginValues = {
  email: string;
  password: string;
  totp?: string;
};
export type LoginErrors = Partial<Record<LoginField, string>>;

export const LOGIN_FIELD_ORDER: readonly LoginField[] = ["email", "password", "totp"];

const totpSchema = z
  .string()
  .trim()
  .min(1, "Ingresa el código de 6 dígitos.")
  .regex(/^\d{6}$/, "El código debe tener exactamente 6 dígitos numéricos.");

/**
 * Valida un campo individual del formulario de contacto usando las mismas
 * reglas Zod que el servidor.
 */
export function validateContactField(field: ContactField, value: string): string | undefined {
  const parsed = contactSchema.shape[field].safeParse(value);
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

/**
 * Valida todo el formulario de contacto antes de enviarlo al servidor.
 */
export function validateContactForm(values: ContactValues): {
  valid: boolean;
  errors: ContactErrors;
} {
  const parsed = contactSchema.safeParse(values);
  if (parsed.success) {
    return { valid: true, errors: {} };
  }

  const errors: ContactErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if ((field === "name" || field === "email" || field === "body") && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return { valid: false, errors };
}

/**
 * Valida un campo individual del formulario de acceso al panel.
 */
export function validateLoginField(
  field: LoginField,
  value: string,
  options: { mfaEnabled?: boolean } = {},
): string | undefined {
  if (field === "totp") {
    if (!options.mfaEnabled) return undefined;
    const parsed = totpSchema.safeParse(value);
    return parsed.success ? undefined : parsed.error.issues[0]?.message;
  }

  const parsed = loginSchema.shape[field].safeParse(value);
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

/**
 * Valida todo el formulario de acceso antes de enviarlo al servidor.
 */
export function validateLoginForm(
  values: LoginValues,
  options: { mfaEnabled?: boolean } = {},
): {
  valid: boolean;
  errors: LoginErrors;
} {
  const errors: LoginErrors = {};
  const parsed = loginSchema.safeParse({
    email: values.email,
    password: values.password,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if ((field === "email" || field === "password") && !errors[field]) {
        errors[field] = issue.message;
      }
    }
  }

  if (options.mfaEnabled) {
    const totpError = validateLoginField("totp", values.totp ?? "", options);
    if (totpError) {
      errors.totp = totpError;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Devuelve el primer campo con error siguiendo el orden visual del formulario.
 */
export function firstInvalidField<K extends string>(
  order: readonly K[],
  errors: Partial<Record<K, string>>,
): K | undefined {
  return order.find((field) => Boolean(errors[field]));
}
