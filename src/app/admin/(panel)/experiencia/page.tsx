import type { Metadata } from "next";
import { SubmitButton } from "@/components/admin/submit-button";
import { errorText, Field, Flash, PageHeader, TextArea } from "@/components/admin/ui";
import type { experience } from "@/db/schema";
import { saveExperience } from "@/lib/actions/content";
import { adminAllExperience } from "@/lib/data";
import { ExperienceListClient } from "./_experience-list-client";

export const metadata: Metadata = {
  title: "Experiencia",
  robots: { index: false },
};

type Experience = typeof experience.$inferSelect;

function ExperienceForm({ item }: { item?: Experience }) {
  return (
    <form action={saveExperience} className="grid gap-4 sm:grid-cols-2">
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <Field
        label="Período"
        name="period"
        defaultValue={item?.period}
        placeholder="2022 — Actualidad"
      />
      <Field label="Orden" name="sortOrder" type="number" defaultValue={item?.sortOrder ?? 0} />
      <Field label="Cargo" name="role" defaultValue={item?.role} required />
      <Field label="Empresa / lugar" name="company" defaultValue={item?.company} required />
      <div className="sm:col-span-2">
        <TextArea
          label="Logros"
          name="highlights"
          defaultValue={item?.highlights.join("\n")}
          rows={4}
          hint="Un logro por línea."
        />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton>{item ? "Guardar cambios" : "Crear entrada"}</SubmitButton>
      </div>
    </form>
  );
}

export default async function AdminExperiencePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
}) {
  const params = await searchParams;
  const items = await adminAllExperience();

  return (
    <>
      <PageHeader title="Experiencia" description="La línea de tiempo que se muestra en el CV.">
        <a
          href="/api/admin/export/experiencia"
          className="border px-3 py-1.5 border-line text-xs text-muted hover:border-accent hover:text-accent"
        >
          Exportar CSV
        </a>
      </PageHeader>
      <Flash
        saved={"saved" in params}
        deleted={"deleted" in params}
        error={errorText(params.error)}
      />

      <details className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir nueva entrada
        </summary>
        <div className="border-t border-line p-5">
          <ExperienceForm />
        </div>
      </details>

      <ExperienceListClient experience={items} />
    </>
  );
}
