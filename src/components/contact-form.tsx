"use client";

import { createRef, type RefObject, useActionState, useEffect, useMemo } from "react";
import { Icon, icons } from "@/components/icons";
import { type ContactState, sendMessage } from "@/lib/actions/contact";
import { CONTACT_ERROR_ID, contactFieldA11y, contactFocusTarget } from "@/lib/contact-a11y";

const initial: ContactState = {};

type ContactRefs = {
  success: RefObject<HTMLDivElement | null>;
  error: RefObject<HTMLParagraphElement | null>;
  name: RefObject<HTMLInputElement | null>;
  email: RefObject<HTMLInputElement | null>;
  body: RefObject<HTMLTextAreaElement | null>;
};

const FIELD_CLASS =
  "w-full border border-line bg-bg px-4 py-3 text-sm transition-colors placeholder:text-muted focus:border-accent aria-[invalid=true]:border-signal";

/** Lleva el foco al campo inválido (o al aviso) para que el error no pase inadvertido. */
function useContactFocus(state: ContactState, refs: ContactRefs) {
  useEffect(() => {
    const target = contactFocusTarget(state);
    if (target) refs[target].current?.focus();
  }, [state, refs]);
}

function MessageField({
  state,
  bodyRef,
}: {
  state: ContactState;
  bodyRef: RefObject<HTMLTextAreaElement | null>;
}) {
  return (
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
        className={`${FIELD_CLASS} resize-y`}
      />
    </div>
  );
}

function ContactFields({ state, refs }: { state: ContactState; refs: ContactRefs }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="nombre" className="mb-1.5 block text-xs font-medium text-muted">
            Nombre
          </label>
          <input
            ref={refs.name}
            id="nombre"
            name="name"
            required
            autoComplete="name"
            placeholder="Tu nombre"
            {...contactFieldA11y(state.field, "name")}
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <label htmlFor="correo" className="mb-1.5 block text-xs font-medium text-muted">
            Correo
          </label>
          <input
            ref={refs.email}
            id="correo"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="tu@correo.cl"
            {...contactFieldA11y(state.field, "email")}
            className={FIELD_CLASS}
          />
        </div>
      </div>

      <MessageField state={state} bodyRef={refs.body} />
    </>
  );
}

function ContactError({
  error,
  errorRef,
}: {
  error?: string;
  errorRef: RefObject<HTMLParagraphElement | null>;
}) {
  if (!error) return null;
  return (
    <p
      ref={errorRef}
      id={CONTACT_ERROR_ID}
      role="alert"
      tabIndex={-1}
      className="border border-signal/40 bg-signal/5 px-4 py-3 text-sm text-signal"
    >
      {error}
    </p>
  );
}

export function ContactForm() {
  const [state, formAction, pending] = useActionState<ContactState, FormData>(sendMessage, initial);
  // Referencias estables: el efecto de foco solo debe reaccionar a cambios de `state`.
  const refs = useMemo<ContactRefs>(
    () => ({
      success: createRef<HTMLDivElement>(),
      error: createRef<HTMLParagraphElement>(),
      name: createRef<HTMLInputElement>(),
      email: createRef<HTMLInputElement>(),
      body: createRef<HTMLTextAreaElement>(),
    }),
    [],
  );

  useEffect(() => {
    if (state.ok) window.dispatchEvent(new Event("pegm-contact-success"));
  }, [state.ok]);

  useContactFocus(state, refs);

  if (state.ok) return <ContactSuccess ref={refs.success} />;

  return (
    <form action={formAction} className="space-y-4">
      <ContactFields state={state} refs={refs} />

      {/* Honeypot anti-bots: invisible para humanos */}
      <input
        type="text"
        name="empresa"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] size-0 opacity-0"
      />

      <ContactError error={state.error} errorRef={refs.error} />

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
