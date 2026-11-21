"use client";

import { useActionState, useRef, useState } from "react";
import { SubmitButton } from "@/components/admin/submit-button";
import { inputClass } from "@/components/admin/ui";
import { FieldError } from "@/components/field-error";
import { type LoginState, login } from "@/lib/actions/auth";
import {
  firstInvalidField,
  LOGIN_FIELD_ORDER,
  type LoginErrors,
  type LoginField,
  type LoginValues,
  validateLoginField,
  validateLoginForm,
} from "@/lib/form-validation";

const initialValues: LoginValues = { email: "", password: "", totp: "" };

function focusField(form: HTMLFormElement | null, name: LoginField | undefined) {
  const control = name ? form?.elements.namedItem(name) : null;
  if (control instanceof HTMLElement) control.focus();
}

export function LoginForm({ from, mfaEnabled = false }: { from: string; mfaEnabled?: boolean }) {
  const [state, formAction] = useActionState<LoginState, FormData>(login, {});
  const [values, setValues] = useState<LoginValues>(initialValues);
  const [touched, setTouched] = useState<Partial<Record<LoginField, boolean>>>({});
  const [errors, setErrors] = useState<LoginErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [serverErrorDirty, setServerErrorDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function handleChange(field: LoginField, nextValue: string) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setServerErrorDirty(true);

    if (touched[field] || hasSubmitted || errors[field]) {
      const nextError = validateLoginField(field, nextValue, { mfaEnabled });
      setErrors((prev) => ({ ...prev, [field]: nextError }));
    }
  }

  function handleBlur(field: LoginField) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const nextError = validateLoginField(field, values[field] ?? "", { mfaEnabled });
    setErrors((prev) => ({ ...prev, [field]: nextError }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const result = validateLoginForm(values, { mfaEnabled });
    if (!result.valid) {
      event.preventDefault();
      setHasSubmitted(true);
      setTouched({ email: true, password: true, totp: mfaEnabled });
      setErrors(result.errors);
      focusField(formRef.current, firstInvalidField(LOGIN_FIELD_ORDER, result.errors));
      return;
    }

    setErrors({});
    setServerErrorDirty(false);
  }

  const fieldClass = (error?: string) =>
    `${inputClass} ${error ? "border-accent bg-accent/5" : ""}`;
  const serverError = !serverErrorDirty ? state.error : undefined;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-6">
      <div className="w-full max-w-sm">
        <p className="font-serif text-4xl tracking-tight">
          Panel<span className="text-accent">.</span>
        </p>
        <p className="mt-3 text-sm text-muted">Acceso restringido al administrador del sitio.</p>

        <form
          ref={formRef}
          noValidate
          action={formAction}
          onSubmit={handleSubmit}
          className="mt-8 space-y-4"
        >
          <input type="hidden" name="from" value={from} />
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase"
            >
              Correo
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@pablogarrido.cl"
              value={values.email}
              onChange={(event) => handleChange("email", event.target.value)}
              onBlur={() => handleBlur("email")}
              aria-invalid={errors.email ? "true" : undefined}
              aria-describedby={errors.email ? "login-email-error" : undefined}
              className={fieldClass(errors.email)}
            />
            <FieldError id="login-email-error" message={errors.email} />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase"
            >
              Contraseña
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={values.password}
              onChange={(event) => handleChange("password", event.target.value)}
              onBlur={() => handleBlur("password")}
              aria-invalid={errors.password ? "true" : undefined}
              aria-describedby={errors.password ? "login-password-error" : undefined}
              className={fieldClass(errors.password)}
            />
            <FieldError id="login-password-error" message={errors.password} />
          </div>

          {mfaEnabled ? (
            <div>
              <label
                htmlFor="login-totp"
                className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase"
              >
                Código de verificación
              </label>
              <input
                id="login-totp"
                name="totp"
                type="text"
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder="123456 (app autenticadora)"
                value={values.totp ?? ""}
                onChange={(event) => handleChange("totp", event.target.value)}
                onBlur={() => handleBlur("totp")}
                aria-invalid={errors.totp ? "true" : undefined}
                aria-describedby={errors.totp ? "login-totp-error" : undefined}
                className={fieldClass(errors.totp)}
              />
              <FieldError id="login-totp-error" message={errors.totp} />
            </div>
          ) : null}

          {serverError ? (
            <p
              role="alert"
              className="border border-accent/40 bg-accent/5 px-3 py-2.5 text-sm text-accent"
            >
              {serverError}
            </p>
          ) : null}

          <SubmitButton className="w-full justify-center">Entrar</SubmitButton>
        </form>

        <p className="mt-6 text-xs text-muted">
          <a
            href={process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app"}
            className="underline underline-offset-4 hover:text-accent"
          >
            ← Volver al sitio público
          </a>
        </p>
      </div>
    </div>
  );
}
