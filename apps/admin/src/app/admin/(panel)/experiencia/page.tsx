import type { Metadata } from "next";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field, PageHeader, TextArea } from "@/components/admin/ui";
import type { experience } from "@/db/schema";
import { deleteExperience, saveExperience } from "@/lib/actions/experience";
import { requireAdminPage } from "@/lib/admin-session";
import { adminAllExperience } from "@/lib/data";

export const metadata: Metadata = {
  title: "Experiencia",
  robots: { index: false },
};

type Experience = typeof experience.$inferSelect;

function experienceDefaults(item?: Experience) {
  if (!item) {
    return {
      period: undefined,
      sortOrder: 0,
      role: undefined,
      company: undefined,
      highlights: undefined,
      submitLabel: "Crear entrada",
    };
  }
  return {
    period: item.period,
    sortOrder: item.sortOrder,
    role: item.role,
    company: item.company,
    highlights: item.highlights.join("\n"),
    submitLabel: "Guardar cambios",
  };
}

function ExperienceForm({ item }: { item?: Experience }) {
  const defaults = experienceDefaults(item);
  return (
    <form action={saveExperience} className="grid gap-4 sm:grid-cols-2">
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <Field
        label="Período"
        name="period"
        defaultValue={defaults.period}
        placeholder="2022 — Actualidad"
      />
      <Field label="Orden" name="sortOrder" type="number" defaultValue={defaults.sortOrder} />
      <Field label="Cargo" name="role" defaultValue={defaults.role} required />
      <Field label="Empresa / lugar" name="company" defaultValue={defaults.company} required />
      <div className="sm:col-span-2">
        <TextArea
          label="Logros"
          name="highlights"
          defaultValue={defaults.highlights}
          rows={4}
          hint="Un logro por línea."
        />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton>{defaults.submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

function ExperienceCard({ item }: { item: Experience }) {
  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg leading-snug">{item.role}</h2>
          <p className="mt-1 text-xs tracking-wider text-accent uppercase">
            {item.company} · {item.period}
          </p>
        </div>
        <form action={deleteExperience}>
          <input type="hidden" name="id" value={item.id} />
          <ConfirmButton message={`¿Eliminar “${item.role}”?`} />
        </form>
      </div>

      <ul className="mt-3 space-y-1 text-sm text-muted">
        {item.highlights.map((highlight) => (
          <li key={highlight}>— {highlight}</li>
        ))}
      </ul>

      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
          Editar
        </summary>
        <div className="mt-4 border-t border-line pt-4">
          <ExperienceForm item={item} />
        </div>
      </details>
    </article>
  );
}

function ExperienceEmpty({ query }: { query: string }) {
  return (
    <p className="border border-line bg-bg p-5 text-sm text-muted">
      {query
        ? `No hay entradas que coincidan con “${query}”.`
        : "Aún no hay entradas de experiencia."}
    </p>
  );
}

export default async function AdminExperiencePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminPage();
  const query = (await searchParams).q ?? "";
  const items = await adminAllExperience({ query });

  return (
    <>
      <PageHeader title="Experiencia" description="La línea de tiempo que se muestra en el CV." />

      <ListToolbar
        query={query}
        placeholder="Buscar por cargo, empresa o logro…"
        clearHref="/admin/experiencia"
      />

      <details className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir nueva entrada
        </summary>
        <div className="border-t border-line p-5">
          <ExperienceForm />
        </div>
      </details>

      <div className="space-y-4">
        {items.map((item) => (
          <ExperienceCard key={item.id} item={item} />
        ))}
        {items.length === 0 ? <ExperienceEmpty query={query} /> : null}
      </div>
    </>
  );
}
