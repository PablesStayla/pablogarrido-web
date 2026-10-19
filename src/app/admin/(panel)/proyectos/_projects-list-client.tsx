"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SortableList } from "@/components/admin/sortable-list";
import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, Field, TextArea } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { deleteProject, deleteProjects, reorderProjects, saveProject } from "@/lib/actions/content";

type Project = {
  id: number;
  title: string;
  category: string;
  year: string;
  summary: string;
  tags: string[];
  featured: boolean;
  sortOrder: number;
};

type EditingState = {
  id: number | null;
  title: string;
  category: string;
  year: string;
  summary: string;
  tags: string;
  featured: boolean;
};

export function ProjectsListClient({ projects }: { projects: Project[] }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState<EditingState | null>(null);

  const toggleSelect = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleSelectAll = () => {
    if (selected.size === projects.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(projects.map((p) => p.id)));
    }
  };

  const isSelected = (id: number) => selected.has(id);

  const startEdit = (project: Project) => {
    setEditing({
      id: project.id,
      title: project.title,
      category: project.category,
      year: project.year,
      summary: project.summary,
      tags: project.tags.join(", "),
      featured: project.featured,
    });
  };

  const cancelEdit = () => setEditing(null);

  const handleReorder = (orderedIds: number[]) => {
    const formData = new FormData();
    for (let i = 0; i < orderedIds.length; i++) {
      formData.append("id", String(orderedIds[i]));
      formData.append("order", String(i));
    }
    reorderProjects(formData);
  };

  const isEditing = (id: number) => editing?.id === id;

  return (
    <div className="space-y-4">
      {/* Barra de acciones masivas */}
      {selected.size > 0 && (
        <div className="border border-line bg-bg rounded p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            {selected.size} seleccionado{selected.size !== 1 ? "s" : ""}
          </div>
          <form action={deleteProjects}>
            {Array.from(selected).map((id) => (
              <input key={id} type="hidden" name="id" value={String(id)} />
            ))}
            <button
              type="submit"
              className="inline-flex items-center gap-2 border border-line px-4 py-2 text-xs text-accent hover:bg-accent/5 hover:text-accent transition-colors"
            >
              <Icon path={icons.trash} className="size-3.5" />
              Eliminar seleccionados
            </button>
          </form>
          <button
            type="button"
            onClick={toggleSelectAll}
            className="text-xs text-muted hover:text-accent"
          >
            {selected.size === projects.length ? "Ninguno" : "Seleccionar todo"}
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="text-xs text-muted hover:text-accent"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Reordenar por arrastrar */}
      <section className="border border-line bg-bg rounded p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-lg">Orden de visualización</h2>
          <p className="text-xs text-muted">
            Arrastra para reordenar los proyectos en el sitio público.
          </p>
        </div>
        <SortableList
          items={projects.map((p) => ({
            id: p.id,
            order: p.sortOrder,
            label: p.title,
          }))}
          onReorder={handleReorder}
          renderItem={(item) => (
            <Link
              href="#"
              onClick={(e) => {
                e.preventDefault();
                const p = projects.find((x) => x.id === item.id);
                if (p) startEdit(p);
              }}
              className="flex items-center gap-3 text-sm text-ink hover:text-accent"
            >
              <span className="text-accent">{item.label}</span>
            </Link>
          )}
        />
      </section>

      {/* Listado con selección masiva y edición inline */}
      <div className="space-y-4">
        {projects.map((project) => (
          <article
            key={project.id}
            className={`border border-line bg-bg rounded p-5 ${
              isSelected(project.id) ? "ring-2 ring-accent/50" : ""
            } ${isEditing(project.id) ? "border-accent" : ""}`}
          >
            {isEditing(project.id) ? (
              <EditProjectForm project={project} onCancel={cancelEdit} />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected(project.id)}
                      onChange={() => toggleSelect(project.id)}
                      className="mt-1.5 h-4 w-4 shrink-0 text-accent border-line rounded focus:ring-accent"
                    />
                    <div>
                      <button
                        type="button"
                        className="font-serif text-lg leading-snug text-ink hover:text-accent hover:underline text-left"
                        onClick={() => startEdit(project)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            startEdit(project);
                          }
                        }}
                      >
                        {project.title}
                      </button>
                      <p className="mt-1 text-xs tracking-wider text-accent uppercase">
                        {project.category} · {project.year}
                        {project.featured ? " · ★ destacado" : ""}
                      </p>
                    </div>
                  </div>
                  <form action={deleteProject}>
                    <input type="hidden" name="id" value={project.id} />
                    <ConfirmButton message={`¿Eliminar “${project.title}”?`} />
                  </form>
                </div>

                <p className="mt-3 text-sm text-muted">{project.summary}</p>
              </>
            )}
          </article>
        ))}
        {projects.length === 0 ? (
          <p className="border border-line bg-bg rounded p-5 text-sm text-muted">
            Aún no hay proyectos. Añade el primero arriba.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function EditProjectForm({ project, onCancel }: { project: Project; onCancel: () => void }) {
  return (
    <form action={saveProject} className="space-y-4 border-t border-line pt-4">
      <input type="hidden" name="id" value={String(project.id)} />
      <div className="sm:grid-cols-2 grid gap-4">
        <Field label="Título" name="title" defaultValue={project.title} required />
        <Field label="Categoría" name="category" defaultValue={project.category} />
        <Field label="Año" name="year" defaultValue={project.year} />
        <div className="sm:col-span-2">
          <TextArea label="Resumen" name="summary" defaultValue={project.summary} rows={3} />
        </div>
        <div className="sm:col-span-2">
          <Field
            label="Etiquetas"
            name="tags"
            defaultValue={project.tags.join(", ")}
            placeholder="Flotación, Recuperación Cu, Pruebas en planta"
            hint="Separadas por coma."
          />
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            label="Destacado en la portada"
            name="featured"
            defaultChecked={project.featured}
          />
        </div>
      </div>
      <div className="flex items-center gap-3 pt-4 border-t border-line">
        <SubmitButton>Guardar cambios</SubmitButton>
        <button
          type="button"
          onClick={onCancel}
          className="border border-line px-4 py-2 text-xs text-muted hover:bg-accent/5 hover:text-accent transition-colors"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
