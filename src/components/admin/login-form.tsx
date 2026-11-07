"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/admin/submit-button";
import { inputClass } from "@/components/admin/ui";
import { type LoginState, login } from "@/lib/actions/auth";

export function LoginForm({ from, mfaEnabled = false }: { from: string; mfaEnabled?: boolean }) {
  const [state, formAction] = useActionState<LoginState, FormData>(login, {});

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-6">
      <div className="w-full max-w-sm">
        <p className="font-serif text-4xl tracking-tight">
          Panel<span className="text-accent">.</span>
        </p>
        <p className="mt-3 text-sm text-muted">Acceso restringido al administrador del sitio.</p>

        <form action={formAction} className="mt-8 space-y-4">
          <input type="hidden" name="from" value={from} />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase">
              Correo
            </span>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@pablogarrido.cl"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase">
              Contraseña
            </span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </label>

          {mfaEnabled ? (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium tracking-wider text-muted uppercase">
                Código de verificación
              </span>
              <input
                name="totp"
                type="text"
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder="123456 (app autenticadora)"
                className={inputClass}
              />
            </label>
          ) : null}

          {state.error ? (
            <p role="alert" className="text-sm text-accent">
              {state.error}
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
