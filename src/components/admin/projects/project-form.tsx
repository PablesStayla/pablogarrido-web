import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, Field, FormField, TextArea } from "@/components/admin/ui";
import type { projects } from "@/db/schema";
import { saveProject } from "@/lib/actions/projects";
import { dateToChileInput } from "@/lib/chile-time";

/** Formulario de alta y edición de proyectos del panel. */

export type Project = typeof projects.$inferSelect;
type ProjectFormValues = {
  id?: number;
  title: string;
  slug: string;
  developmentStatus: string;
  category: string;
  year: string;
  summary: string;
  problem: string;
  featuresText: string;
  demoUrl: string;
  repoUrl: string;
  outcome: string;
  tagsText: string;
  published: boolean;
  featured: boolean;
  publishAt: string;
  sortOrder: number;
  submitLabel: string;
};

const EMPTY_FORM_VALUES: ProjectFormValues = {
  title: "",
  slug: "",
  developmentStatus: "completado",
  category: "",
  year: "",
  summary: "",
  problem: "",
  featuresText: "",
  demoUrl: "",
  repoUrl: "",
  outcome: "",
  tagsText: "",
  published: true,
  featured: false,
  publishAt: "",
  sortOrder: 0,
  submitLabel: "Crear proyecto",
};

function formValuesFor(project?: Project): ProjectFormValues {
  if (!project) return EMPTY_FORM_VALUES;
  return {
    id: project.id,
    title: project.title,
    slug: project.slug,
    developmentStatus: project.developmentStatus || "completado",
    category: project.category,
    year: project.year,
    summary: project.summary,
    problem: project.problem,
    featuresText: project.features.join("\n"),
    demoUrl: project.demoUrl,
    repoUrl: project.repoUrl,
    outcome: project.outcome,
    tagsText: project.tags.join(", "),
    published: project.status === "published",
    featured: project.featured,
    publishAt: dateToChileInput(project.publishAt),
    sortOrder: project.sortOrder,
    submitLabel: "Guardar cambios",
  };
}

function ProjectIdentityFields({ values }: { values: ProjectFormValues }) {
  return (
    <>
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="sm:col-span-2">
        <Field label="Título" name="title" defaultValue={values.title} required />
      </div>
      <Field
        label="Slug (URL)"
        name="slug"
        defaultValue={values.slug}
        placeholder="ej: mi-producto-tecnico"
        hint="Identificador en /proyectos/slug. Opcional: si se omite, se genera del título."
      />
      <FormField.Root>
        <FormField.Label htmlFor="project-developmentStatus">Estado de desarrollo</FormField.Label>
        <FormField.Select
          id="project-developmentStatus"
          name="developmentStatus"
          defaultValue={values.developmentStatus}
        >
          <option value="completado">Completado</option>
          <option value="mvp">MVP Funcional</option>
          <option value="en_desarrollo">En desarrollo</option>
          <option value="prototipo">Prototipo</option>
        </FormField.Select>
      </FormField.Root>
      <Field label="Categoría" name="category" defaultValue={values.category} />
      <Field label="Año" name="year" defaultValue={values.year} />
    </>
  );
}

function ProjectContentFields({ values }: { values: ProjectFormValues }) {
  return (
    <>
      <div className="sm:col-span-2">
        <TextArea label="Resumen" name="summary" ai defaultValue={values.summary} rows={3} />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Problema que resuelve"
          name="problem"
          defaultValue={values.problem}
          rows={2}
          placeholder="Describe la necesidad técnica o industrial que este producto o desarrollo aborda…"
          hint="Aparece en la ficha individual de producto."
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Funcionalidades clave"
          name="features"
          defaultValue={values.featuresText}
          rows={3}
          placeholder="Una funcionalidad por línea…"
          hint="Lista de capacidades y características del MVP."
        />
      </div>
      <Field
        label="Demo desplegada (URL)"
        name="demoUrl"
        defaultValue={values.demoUrl}
        placeholder="https://… o vacío si usa el visor interno"
      />
      <Field
        label="Repositorio GitHub (URL)"
        name="repoUrl"
        defaultValue={values.repoUrl}
        placeholder="https://github.com/PablesStayla/…"
      />
      <div className="sm:col-span-2">
        <TextArea
          label="Resultado"
          name="outcome"
          defaultValue={values.outcome}
          rows={2}
          placeholder="8 simulaciones CFD 2D sobre un protocolo experimental reproducible…"
          hint="Evidencia breve que aparece bajo el resumen en la portada."
        />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Etiquetas"
          name="tags"
          defaultValue={values.tagsText}
          placeholder="Flotación, Recuperación Cu, Pruebas en planta"
          hint="Separadas por coma."
        />
      </div>
    </>
  );
}

function ProjectPublishingFields({ values }: { values: ProjectFormValues }) {
  return (
    <>
      <Checkbox label="Publicado en el sitio" name="published" defaultChecked={values.published} />
      <Checkbox label="Destacado en la portada" name="featured" defaultChecked={values.featured} />
      <div className="sm:col-span-2">
        <Field
          label="Publicación programada"
          name="publishAt"
          type="datetime-local"
          defaultValue={values.publishAt}
          hint="Opcional y en hora de Chile: si es futura, el proyecto no se muestra hasta esa fecha."
        />
      </div>
      <Field label="Orden" name="sortOrder" type="number" defaultValue={values.sortOrder} />
      <div className="sm:col-span-2">
        <SubmitButton>{values.submitLabel}</SubmitButton>
      </div>
    </>
  );
}

export function ProjectForm({ project }: { project?: Project }) {
  const values = formValuesFor(project);
  return (
    <form action={saveProject} className="grid gap-4 sm:grid-cols-2">
      <ProjectIdentityFields values={values} />
      <ProjectContentFields values={values} />
      <ProjectPublishingFields values={values} />
    </form>
  );
}
