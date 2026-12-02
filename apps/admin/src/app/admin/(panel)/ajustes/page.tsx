import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field, PageHeader, TextArea } from "@/components/admin/ui";
import { revalidateAllWebTags, revokeAllAdminSessions } from "@/lib/actions/operations";
import { changePassword, saveSettings } from "@/lib/actions/settings";
import { requireAdminPage } from "@/lib/admin-session";
import { adminGetSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "Ajustes",
  robots: { index: false },
};

function SecurityOperationsSection({ mfaEnabled }: { mfaEnabled: boolean }) {
  return (
    <section className="mt-10 border border-line bg-bg">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="font-serif text-lg">Sesiones, MFA y sincronización</h2>
          <p className="mt-1 text-xs text-muted">
            Control de sesiones activas e invalidación inmediata de caché pública.
          </p>
        </div>
        <span
          className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${
            mfaEnabled ? "border-accent/50 text-accent" : "border-line text-muted"
          }`}
        >
          {mfaEnabled ? "MFA TOTP activo" : "MFA TOTP opcional"}
        </span>
      </header>
      <div className="flex flex-wrap items-center gap-3 p-5">
        <form action={revokeAllAdminSessions}>
          <input type="hidden" name="from" value="/admin/ajustes" />
          <ConfirmButton message="¿Invalidar todas las demás sesiones abiertas en otros navegadores?">
            Cerrar sesiones en otros dispositivos
          </ConfirmButton>
        </form>
        <form action={revalidateAllWebTags}>
          <input type="hidden" name="from" value="/admin/ajustes" />
          <SubmitButton variant="ghost">Invalidar caché web ahora</SubmitButton>
        </form>
        <Link
          href="/admin/sistema"
          className="inline-flex min-h-11 items-center border border-line px-3.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
        >
          Abrir Centro del sistema →
        </Link>
      </div>
    </section>
  );
}

export default async function AdminSettingsPage() {
  await requireAdminPage();
  const settings = await adminGetSettings();
  const mfaEnabled = Boolean(process.env.ADMIN_TOTP_SECRET?.trim());

  return (
    <>
      <PageHeader
        title="Ajustes"
        description="Identidad, contacto y textos principales del sitio. Se aplican en el sitio público de inmediato."
      />

      {settings ? (
        <form action={saveSettings} className="space-y-10">
          {/* Identidad */}
          <section className="border border-line bg-bg">
            <header className="border-b border-line px-5 py-4">
              <h2 className="font-serif text-lg">Identidad</h2>
            </header>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Nombre" name="name" defaultValue={settings.name} required />
              <Field
                label="Título profesional"
                name="title"
                defaultValue={settings.title}
                required
              />
              <div className="sm:col-span-2">
                <TextArea
                  label="Titular corto (tagline)"
                  name="tagline"
                  defaultValue={settings.tagline}
                  rows={2}
                />
              </div>
              <Field label="Ubicación" name="location" defaultValue={settings.location} />
              <Field
                label="Disponibilidad"
                name="availability"
                defaultValue={settings.availability}
              />
            </div>
          </section>

          {/* Contacto */}
          <section className="border border-line bg-bg">
            <header className="border-b border-line px-5 py-4">
              <h2 className="font-serif text-lg">Contacto</h2>
            </header>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Correo" name="email" type="email" defaultValue={settings.email} />
              <Field label="LinkedIn (URL)" name="linkedin" defaultValue={settings.linkedin} />
              <div className="sm:col-span-2">
                <Field label="GitHub (URL)" name="github" defaultValue={settings.github} />
              </div>
            </div>
          </section>

          {/* Sobre mí */}
          <section className="border border-line bg-bg">
            <header className="border-b border-line px-5 py-4">
              <h2 className="font-serif text-lg">Sobre mí</h2>
              <p className="mt-1 text-xs text-muted">
                Tres párrafos que se muestran en la portada.
              </p>
            </header>
            <div className="space-y-4 p-5">
              <Field label="Encabezado" name="aboutHeading" defaultValue={settings.aboutHeading} />
              <TextArea
                label="Párrafo 1"
                name="aboutP1"
                ai
                defaultValue={settings.aboutP1}
                rows={4}
              />
              <TextArea
                label="Párrafo 2"
                name="aboutP2"
                ai
                defaultValue={settings.aboutP2}
                rows={4}
              />
              <TextArea
                label="Párrafo 3"
                name="aboutP3"
                ai
                defaultValue={settings.aboutP3}
                rows={4}
              />
            </div>
          </section>

          <SubmitButton>Guardar ajustes</SubmitButton>
        </form>
      ) : (
        <p className="border border-line bg-bg p-5 text-sm text-muted">
          No se encontró la fila de ajustes. Ejecuta{" "}
          <code className="text-accent">npm run db:reset</code> para regenerar la base de datos.
        </p>
      )}

      {/* Contraseña */}
      <section className="mt-12 border border-line bg-bg">
        <header className="border-b border-line px-5 py-4">
          <h2 className="font-serif text-lg">Cambiar contraseña</h2>
          <p className="mt-1 text-xs text-muted">
            Mínimo 8 caracteres. La sesión actual no se cierra.
          </p>
        </header>
        <form action={changePassword} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Contraseña actual" name="current" type="password" required />
          <Field label="Nueva contraseña" name="next" type="password" required min="8" />
          <div className="sm:col-span-2">
            <SubmitButton variant="ghost">Actualizar contraseña</SubmitButton>
          </div>
        </form>
      </section>

      <SecurityOperationsSection mfaEnabled={mfaEnabled} />
    </>
  );
}
