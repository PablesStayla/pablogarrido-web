import type { Metadata } from "next";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, errorText, Field, Flash, PageHeader, TextArea } from "@/components/admin/ui";
import type { templates } from "@/db/schema";
import { deleteTemplate, saveTemplate } from "@/lib/actions/courses";
import { adminAllTemplates } from "@/lib/data";

export const metadata: Metadata = {
  title: "Plantillas",
  robots: { index: false },
};

const clp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

type Template = typeof templates.$inferSelect;

function StatusBadge({ status }: { status: string }) {
  const published = status === "published";
  return (
    <span
      className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${
        published ? "border-accent/50 text-accent" : "border-line text-muted"
      }`}
    >
      {published ? "Publicado" : "Borrador"}
    </span>
  );
}

function templateIdInput(plantilla?: Template) {
  return plantilla ? <input type="hidden" name="id" value={plantilla.id} /> : null;
}

function templateTitleDefault(plantilla?: Template) {
  return plantilla?.title ?? "";
}

function templateSlugDefault(plantilla?: Template) {
  return plantilla?.slug ?? "";
}

function templateDescriptionDefault(plantilla?: Template) {
  return plantilla?.descriptionMd ?? "";
}

function templatePriceDefault(plantilla?: Template) {
  return plantilla?.priceClp ?? 0;
}

function templateFileNameDefault(plantilla?: Template) {
  return plantilla?.fileName ?? "";
}

function templateOrderDefault(plantilla?: Template) {
  return plantilla?.sortOrder ?? 0;
}

function templatePublishedDefault(plantilla?: Template) {
  return plantilla?.status === "published";
}

function templateSubmitLabel(plantilla?: Template) {
  return plantilla ? "Guardar cambios" : "Crear plantilla";
}

function TemplateForm({ plantilla }: { plantilla?: Template }) {
  return (
    <form action={saveTemplate} className="grid gap-4 sm:grid-cols-2">
      {templateIdInput(plantilla)}
      <div className="sm:col-span-2">
        <Field
          label="Título"
          name="title"
          defaultValue={templateTitleDefault(plantilla)}
          required
        />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Slug"
          name="slug"
          defaultValue={templateSlugDefault(plantilla)}
          required
          hint="Minúsculas con guiones: balance-de-masa."
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Descripción (Markdown)"
          name="descriptionMd"
          defaultValue={templateDescriptionDefault(plantilla)}
          rows={6}
        />
      </div>
      <Field
        label="Precio (CLP)"
        name="priceClp"
        type="number"
        min="0"
        step="1"
        defaultValue={templatePriceDefault(plantilla)}
      />
      <Field
        label="Archivo"
        name="fileName"
        defaultValue={templateFileNameDefault(plantilla)}
        required
        hint="Ruta relativa dentro de la carpeta privada de plantillas."
      />
      <Checkbox
        label="Publicado"
        name="published"
        defaultChecked={templatePublishedDefault(plantilla)}
      />
      <Field
        label="Orden"
        name="sortOrder"
        type="number"
        defaultValue={templateOrderDefault(plantilla)}
      />
      <div className="sm:col-span-2">
        <SubmitButton>{templateSubmitLabel(plantilla)}</SubmitButton>
      </div>
    </form>
  );
}

export default async function AdminTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
}) {
  const params = await searchParams;
  const items = await adminAllTemplates();

  return (
    <>
      <PageHeader
        title="Plantillas"
        description="Plantillas descargables: planillas y hojas de cálculo que se venden por separado."
      >
        <a
          href="/api/admin/export/plantillas"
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
          + Añadir nueva plantilla
        </summary>
        <div className="border-t border-line p-5">
          <TemplateForm />
        </div>
      </details>

      <div className="space-y-4">
        {items.map((plantilla) => (
          <article key={plantilla.id} className="border border-line bg-bg p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg leading-snug">{plantilla.title}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs tracking-wider text-muted uppercase">
                  <StatusBadge status={plantilla.status} />
                  <span>{plantilla.slug}</span>
                  <span>{clp.format(plantilla.priceClp)}</span>
                  <span>{plantilla.fileName}</span>
                  <span>orden {plantilla.sortOrder}</span>
                </p>
              </div>
              <form action={deleteTemplate}>
                <input type="hidden" name="id" value={plantilla.id} />
                <ConfirmButton message={`¿Eliminar “${plantilla.title}”?`} />
              </form>
            </div>

            <details className="mt-4">
              <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
                Editar
              </summary>
              <div className="mt-4 border-t border-line pt-4">
                <TemplateForm plantilla={plantilla} />
              </div>
            </details>
          </article>
        ))}
        {items.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            Aún no hay plantillas. Añade la primera arriba.
          </p>
        ) : null}
      </div>
    </>
  );
}
