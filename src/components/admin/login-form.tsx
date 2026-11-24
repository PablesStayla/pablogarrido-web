"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/admin/submit-button";
import { inputClass } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { type LoginState, login } from "@/lib/actions/auth";

const PUBLIC_SITE_URL =
  process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

function LoginAside({ mfaEnabled }: { mfaEnabled: boolean }) {
  return (
    <aside className="admin-rail admin-rail-art flex flex-col justify-between gap-10 px-7 py-8 sm:px-10 lg:px-14 lg:py-14">
      <div>
        <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">
          Panel<span className="text-[var(--admin-rail-active)]">.</span>
        </h1>
        <p className="mt-3 max-w-xs text-sm text-[var(--admin-rail-muted)]">
          Acceso restringido al administrador del sitio.
        </p>
      </div>

      <div className="hidden lg:block">
        <p className="max-w-sm font-serif text-2xl leading-snug text-[var(--admin-rail-ink)]">
          Contenido, métricas y auditoría del sitio en un solo lugar.
        </p>
        <dl className="mt-10 grid max-w-sm grid-cols-2 gap-6 border-t border-[var(--admin-rail-line)] pt-6">
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.18em] text-[var(--admin-rail-muted)] uppercase">
              Sitio
            </dt>
            <dd className="mt-1.5 text-xs text-[var(--admin-rail-ink)]">pablogarrido.cl</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.18em] text-[var(--admin-rail-muted)] uppercase">
              Sesión
            </dt>
            <dd className="mt-1.5 text-xs text-[var(--admin-rail-ink)]">
              {mfaEnabled ? "Firma + 2FA" : "Firma HS256"}
            </dd>
          </div>
        </dl>
      </div>
    </aside>
  );
}

export function LoginForm({ from, mfaEnabled = false }: { from: string; mfaEnabled?: boolean }) {
  const [state, formAction] = useActionState<LoginState, FormData>(login, {});

  return (
    <div className="flex min-h-dvh flex-col bg-bg lg:grid lg:grid-cols-[1.05fr_1fr]">
      <LoginAside mfaEnabled={mfaEnabled} />

      <main className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-10 lg:px-14 lg:py-14">
        <div className="mx-auto w-full max-w-sm">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-accent uppercase">
              Administración
            </p>
            <ThemeToggle />
          </div>
          <h2 className="mt-2 font-serif text-2xl tracking-tight">Iniciar sesión</h2>
          <p className="mt-2 text-sm text-muted">
            Usa tus credenciales de administrador para continuar.
          </p>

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
              <p
                role="alert"
                className="flex items-start gap-2 border border-signal/40 bg-signal/5 px-3 py-2.5 text-sm text-signal"
              >
                <Icon path={icons.alertCircle} className="mt-0.5 size-4 shrink-0" />
                {state.error}
              </p>
            ) : null}

            <SubmitButton className="w-full justify-center">Entrar</SubmitButton>
          </form>

          <p className="mt-6 text-xs text-muted">
            <a href={PUBLIC_SITE_URL} className="underline underline-offset-4 hover:text-accent">
              ← Volver al sitio público
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
