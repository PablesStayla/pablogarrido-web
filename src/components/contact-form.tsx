"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FieldError } from "@/components/field-error";
import { Icon, icons } from "@/components/icons";
import { type ContactState, sendMessage } from "@/lib/actions/contact";
import {
  CONTACT_FIELD_ORDER,
  type ContactErrors,
  type ContactField,
  type ContactValues,
  firstInvalidField,
  validateContactField,
  validateContactForm,
} from "@/lib/form-validation";

const initial: ContactState = {};
const initialValues: ContactValues = { name: "", email: "", body: "" };

export function ContactForm() {
  const [state, formAction, pending] = useActionState<ContactState, FormData>(sendMessage, initial);
  const [values, setValues] = useState<ContactValues>(initialValues);
  const [touched, setTouched] = useState<Partial<Record<ContactField, boolean>>>({});
  const [errors, setErrors] = useState<ContactErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [serverErrorDirty, setServerErrorDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) window.dispatchEvent(new Event("pegm-contact-success"));
  }, [state.ok]);

  if (state.ok) {
    return (
      <div className="flex h-full min-h-64 flex-col items-center justify-center border border-line bg-surface p-8 text-center">
        <span className="flex size-11 items-center justify-center rounded-full border border-accent text-accent">
          <Icon path={icons.check} className="size-5" />
        </span>
        <h3 className="mt-4 font-serif text-xl">¡Mensaje enviado!</h3>
        <div className="mt-2 max-w-xs text-sm text-muted">
          Gracias por escribirme. Te responderé a la brevedad.
        </div>
      </div>
    );
  }

  function handleChange(field: ContactField, nextValue: string) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setServerErrorDirty(true);

    if (touched[field] || hasSubmitted || errors[field]) {
      const nextError = validateContactField(field, nextValue);
      setErrors((prev) => ({ ...prev, [field]: nextError }));
    }
  }

  function handleBlur(field: ContactField) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const nextError = validateContactField(field, values[field]);
    setErrors((prev) => ({ ...prev, [field]: nextError }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const result = validateContactForm(values);
    if (!result.valid) {
      event.preventDefault();
      setHasSubmitted(true);
      setTouched({ name: true, email: true, body: true });
      setErrors(result.errors);
      const firstField = firstInvalidField(CONTACT_FIELD_ORDER, result.errors);
      if (firstField) {
        const control = formRef.current?.elements.namedItem(firstField);
        if (control instanceof HTMLElement) control.focus();
      }
      return;
    }

    setErrors({});
    setServerErrorDirty(false);
  }

  const baseField =
    "w-full border bg-bg px-4 py-3 text-sm text-ink transition-colors placeholder:text-muted focus:border-accent";
  const fieldClass = (hasError?: string) =>
    `${baseField} ${hasError ? "border-accent bg-accent/5" : "border-line"}`;
  const bodyLength = values.body.trim().length;
  const serverError = !serverErrorDirty ? state.error : undefined;

  return (
    <form
      ref={formRef}
      noValidate
      action={formAction}
      onSubmit={handleSubmit}
      className="space-y-4 text-ink"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="nombre"
            className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase"
          >
            Nombre
          </label>
          <input
            id="nombre"
            name="name"
            required
            autoComplete="name"
            placeholder="Tu nombre"
            value={values.name}
            onChange={(event) => handleChange("name", event.target.value)}
            onBlur={() => handleBlur("name")}
            aria-invalid={errors.name ? "true" : undefined}
            aria-describedby={errors.name ? "nombre-error" : undefined}
            className={fieldClass(errors.name)}
          />
          <FieldError id="nombre-error" message={errors.name} />
        </div>
        <div>
          <label
            htmlFor="correo"
            className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase"
          >
            Correo
          </label>
          <input
            id="correo"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="tu@correo.cl"
            value={values.email}
            onChange={(event) => handleChange("email", event.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={errors.email ? "true" : undefined}
            aria-describedby={errors.email ? "correo-error" : undefined}
            className={fieldClass(errors.email)}
          />
          <FieldError id="correo-error" message={errors.email} />
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <label
            htmlFor="mensaje"
            className="block text-xs font-medium tracking-wider text-muted uppercase"
          >
            Mensaje
          </label>
          <span id="mensaje-contador" className="text-xs text-muted tabular-nums">
            {bodyLength < 10 ? `${bodyLength}/10 mín.` : `${bodyLength}/5000`}
          </span>
        </div>
        <textarea
          id="mensaje"
          name="body"
          required
          rows={5}
          minLength={10}
          maxLength={5000}
          placeholder="Cuéntame sobre tu proyecto o consulta…"
          value={values.body}
          onChange={(event) => handleChange("body", event.target.value)}
          onBlur={() => handleBlur("body")}
          aria-invalid={errors.body ? "true" : undefined}
          aria-describedby={errors.body ? "mensaje-error mensaje-contador" : "mensaje-contador"}
          className={`${fieldClass(errors.body)} resize-y`}
        />
        <FieldError id="mensaje-error" message={errors.body} />
      </div>

      {/* Honeypot anti-bots: invisible para humanos */}
      <input
        type="text"
        name="empresa"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] size-0 opacity-0"
      />

      {serverError ? (
        <div
          role="alert"
          className="border border-accent/40 bg-accent/5 px-4 py-3 text-sm text-accent"
        >
          {serverError}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 bg-ink px-6 py-3 text-sm text-bg transition-colors hover:bg-accent disabled:opacity-60"
      >
        {pending ? "Enviando…" : "Enviar mensaje"}
        <Icon path={icons.send} className="size-3.5" />
      </button>
    </form>
  );
}
