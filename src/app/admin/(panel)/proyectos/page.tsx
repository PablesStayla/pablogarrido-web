import type { Metadata } from "next";
import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, errorText, Field, Flash, PageHeader, TextArea } from "@/components/admin/ui";
import type { projects } from "@/db/schema";
import { saveProject } from "@/lib/actions/content";
import { adminAllProjects } from "@/lib/data";
import { ProjectsListClient } from "./_projects-list-client";

export const metadata: Metadata = {
  title: "Proyectos",
  robots: { index: false },
};

type Project = typeof projects.$inferSelect;

function ProjectForm({ project }: { project?: Project }) {
  return (
    <form action={saveProject} className="grid gap-4 sm:grid-cols-2">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}
      <div className="sm:col-span-2">
        <Field label="Título" name="title" defaultValue={project?.title} required />
      </div>
      <Field label="Categoría" name="category" defaultValue={project?.category} />
      <Field label="Año" name="year" defaultValue={project?.year} />
      <div className="sm:col-span-2">
        <TextArea label="Resumen" name="summary" defaultValue={project?.summary} rows={3} />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Etiquetas"
          name="tags"
          defaultValue={project?.tags.join(", ")}
          placeholder="Flotación, Recuperación Cu, Pruebas en planta"
          hint="Separadas por coma."
        />
      </div>
      <Checkbox
        label="Destacado en la portada"
        name="featured"
        defaultChecked={project?.featured}
      />
      <div className="sm:col-span-2">
        <SubmitButton>{project ? "Guardar cambios" : "Crear proyecto"}</SubmitButton>
      </div>
    </form>
  );
}

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
}) {
  const params = await searchParams;
  const items = await adminAllProjects();

  return (
    <>
      <PageHeader
        title="Proyectos"
        description="El portafolio que se muestra en la portada y en /proyectos."
      >
        <a
          href="/api/admin/export/proyectos"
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
          + Añadir nuevo proyecto
        </summary>
        <div className="border-t border-line p-5">
          <ProjectForm />
        </div>
      </details>

      <ProjectsListClient projects={items} />
    </>
  );
}
