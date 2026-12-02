import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, Field, PageHeader, TextArea } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import type { templates } from "@/db/schema";
import { deleteTemplate, saveTemplate } from "@/lib/actions/courses";
import { requireAdminPage } from "@/lib/admin-session";
import { dateToChileInput, formatChileDateTime } from "@/lib/chile-time";
import { adminAllTemplates } from "@/lib/data";
import { PUBLISH_LABELS, publishState } from "@/lib/publish";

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

function StatusBadge({ status, publishAt }: { status: string; publishAt: Date | null }) {
  const state = publishState(status, publishAt);
  const tone =
    state === "published"
      ? "border-accent/50 text-accent"
      : state === "scheduled"
        ? "border-signal/50 text-signal"
        : "border-line text-muted";
  return (
    <span className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${tone}`}>
      {PUBLISH_LABELS[state]}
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

function templatePublishAtDefault(plantilla?: Template) {
  return dateToChileInput(plantilla?.publishAt);
}

function templateSubmitLabel(plantilla?: Template) {
  return plantilla ? "Guardar cambios" : "Crear plantilla";
}

function TemplateTextFields({ plantilla }: { plantilla?: Template }) {
  return (
    <>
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
    </>
  );
}

function TemplateCommerceFields({ plantilla }: { plantilla?: Template }) {
  return (
    <>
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
      <div className="sm:col-span-2">
        <Field
          label="Publicación programada"
          name="publishAt"
          type="datetime-local"
          defaultValue={templatePublishAtDefault(plantilla)}
          hint="Opcional y en hora de Chile: si es futura, la plantilla no se muestra hasta esa fecha."
        />
      </div>
      <Field
        label="Orden"
        name="sortOrder"
        type="number"
        defaultValue={templateOrderDefault(plantilla)}
      />
    </>
  );
}

function TemplateForm({ plantilla }: { plantilla?: Template }) {
  return (
    <form action={saveTemplate} className="grid gap-4 sm:grid-cols-2">
      {templateIdInput(plantilla)}
      <TemplateTextFields plantilla={plantilla} />
      <TemplateCommerceFields plantilla={plantilla} />
      <div className="sm:col-span-2">
        <SubmitButton>{templateSubmitLabel(plantilla)}</SubmitButton>
      </div>
    </form>
  );
}

const TEMPLATE_STATUSES = new Set(["draft", "published", "scheduled"]);
type TemplateStatusFilter = "draft" | "published" | "scheduled";

function parseTemplateStatus(raw?: string): TemplateStatusFilter | undefined {
  return raw && TEMPLATE_STATUSES.has(raw) ? (raw as TemplateStatusFilter) : undefined;
}

function buildTemplateQuery(query: string, extra: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: query || undefined, ...extra })) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function TemplateCard({ plantilla }: { plantilla: Template }) {
  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg leading-snug">{plantilla.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs tracking-wider text-muted uppercase">
            <StatusBadge status={plantilla.status} publishAt={plantilla.publishAt} />
            <span>{plantilla.slug}</span>
            <span>{clp.format(plantilla.priceClp)}</span>
            <span>{plantilla.fileName}</span>
            <span>orden {plantilla.sortOrder}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/historial?entity=plantilla&id=${plantilla.id}&back=/admin/plantillas`}
            className="inline-flex min-h-9 items-center gap-1.5 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Icon path={icons.history} className="size-3.5" />
            Historial
          </Link>
          <form action={deleteTemplate}>
            <input type="hidden" name="id" value={plantilla.id} />
            <ConfirmButton message={`¿Mover “${plantilla.title}” a la papelera?`} />
          </form>
        </div>
      </div>

      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <span>Actualizada el {formatChileDateTime(plantilla.updatedAt)}</span>
        {plantilla.publishAt ? <span>· {formatChileDateTime(plantilla.publishAt)}</span> : null}
      </p>

      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
          Editar
        </summary>
        <div className="mt-4 border-t border-line pt-4">
          <TemplateForm plantilla={plantilla} />
        </div>
      </details>
    </article>
  );
}

const TEMPLATE_FILTERS: { label: string; value: TemplateStatusFilter | undefined }[] = [
  { label: "Todas", value: undefined },
  { label: "Publicadas", value: "published" },
  { label: "Programadas", value: "scheduled" },
  { label: "Borradores", value: "draft" },
];

/** Filtros por estado del listado; cada uno conserva la búsqueda actual. */
function templateFilters(query: string, status: TemplateStatusFilter | undefined) {
  return TEMPLATE_FILTERS.map((filter) => ({
    label: filter.label,
    href: `/admin/plantillas${buildTemplateQuery(query, { status: filter.value })}`,
    active: status === filter.value,
  }));
}

export default async function AdminTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; new?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const query = params.q ?? "";
  const status = parseTemplateStatus(params.status);
  const items = await adminAllTemplates({ query, status });
  const emptyMessage =
    query || status
      ? "No hay plantillas que coincidan con los filtros."
      : "Aún no hay plantillas. Añade la primera arriba.";

  return (
    <>
      <PageHeader
        title="Plantillas"
        description="Plantillas descargables: planillas y hojas de cálculo que se venden por separado."
      />

      <ListToolbar
        query={query}
        placeholder="Buscar por título, slug o descripción…"
        hidden={{ status }}
        clearHref={`/admin/plantillas${buildTemplateQuery(query, { q: undefined })}`}
        filters={templateFilters(query, status)}
      />

      <details open={params.new === "1"} className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir nueva plantilla
        </summary>
        <div className="border-t border-line p-5">
          <TemplateForm />
        </div>
      </details>

      <div className="space-y-4">
        {items.map((plantilla) => (
          <TemplateCard key={plantilla.id} plantilla={plantilla} />
        ))}
        {items.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">{emptyMessage}</p>
        ) : null}
      </div>
    </>
  );
}
