"use client";

import { type RefObject, useActionState, useEffect, useRef } from "react";
import { Icon, icons } from "@/components/icons";
import { type ContactState, sendMessage } from "@/lib/actions/contact";
import { CONTACT_ERROR_ID, contactFieldA11y, contactFocusTarget } from "@/lib/contact-a11y";

const initial: ContactState = {};

export function ContactForm() {
  const [state, formAction, pending] = useActionState<ContactState, FormData>(sendMessage, initial);
  const successRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state.ok) window.dispatchEvent(new Event("pegm-contact-success"));
  }, [state.ok]);

  // Lleva el foco al campo inválido (o al aviso) para que el error no pase inadvertido.
  useEffect(() => {
    const targets = {
      success: successRef,
      error: errorRef,
      name: nameRef,
      email: emailRef,
      body: bodyRef,
    };
    const target = contactFocusTarget(state);
    if (target) targets[target].current?.focus();
  }, [state]);

  if (state.ok) return <ContactSuccess ref={successRef} />;

  const field =
    "w-full border border-line bg-bg px-4 py-3 text-sm transition-colors placeholder:text-muted focus:border-accent aria-[invalid=true]:border-signal";

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="nombre" className="mb-1.5 block text-xs font-medium text-muted">
            Nombre
          </label>
          <input
            ref={nameRef}
            id="nombre"
            name="name"
            required
            autoComplete="name"
            placeholder="Tu nombre"
            {...contactFieldA11y(state.field, "name")}
            className={field}
          />
        </div>
        <div>
          <label htmlFor="correo" className="mb-1.5 block text-xs font-medium text-muted">
            Correo
          </label>
          <input
            ref={emailRef}
            id="correo"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="tu@correo.cl"
            {...contactFieldA11y(state.field, "email")}
            className={field}
          />
        </div>
      </div>

      <div>
        <label htmlFor="mensaje" className="mb-1.5 block text-xs font-medium text-muted">
          Mensaje
        </label>
        <textarea
          ref={bodyRef}
          id="mensaje"
          name="body"
          required
          rows={5}
          minLength={10}
          placeholder="Cuéntame sobre tu proyecto o consulta…"
          {...contactFieldA11y(state.field, "body")}
          className={`${field} resize-y`}
        />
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

      {state.error ? (
        <p
          ref={errorRef}
          id={CONTACT_ERROR_ID}
          role="alert"
          tabIndex={-1}
          className="border border-signal/40 bg-signal/5 px-4 py-3 text-sm text-signal"
        >
          {state.error}
        </p>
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

function ContactSuccess({ ref }: { ref: RefObject<HTMLDivElement | null> }) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="status"
      aria-live="polite"
      className="flex h-full min-h-64 flex-col items-center justify-center border border-line bg-surface p-8 text-center"
    >
      <span className="flex size-11 items-center justify-center rounded-full border border-accent text-accent">
        <Icon path={icons.check} className="size-5" />
      </span>
      <h3 className="mt-4 font-serif text-xl">¡Mensaje enviado!</h3>
      <p className="mt-2 max-w-xs text-sm text-muted">
        Gracias por escribirme. Te responderé a la brevedad.
      </p>
    </div>
  );
}
