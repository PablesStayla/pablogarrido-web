"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SortableList } from "@/components/admin/sortable-list";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field, TextArea } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import {
  deleteExperience,
  deleteExperiences,
  reorderExperience,
  saveExperience,
} from "@/lib/actions/content";

type Experience = {
  id: number;
  period: string;
  role: string;
  company: string;
  highlights: string[];
  sortOrder: number;
};

type EditingState = {
  id: number | null;
  period: string;
  role: string;
  company: string;
  highlights: string;
};

export function ExperienceListClient({ experience }: { experience: Experience[] }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState<EditingState | null>(null);

  const toggleSelect = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleSelectAll = () => {
    if (selected.size === experience.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(experience.map((e) => e.id)));
    }
  };

  const isSelected = (id: number) => selected.has(id);

  const startEdit = (item: Experience) => {
    setEditing({
      id: item.id,
      period: item.period,
      role: item.role,
      company: item.company,
      highlights: item.highlights.join("\n"),
    });
  };

  const cancelEdit = () => setEditing(null);

  const handleReorder = (orderedIds: number[]) => {
    const formData = new FormData();
    for (let i = 0; i < orderedIds.length; i++) {
      formData.append("id", String(orderedIds[i]));
      formData.append("order", String(i));
    }
    reorderExperience(formData);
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
          <form action={deleteExperiences}>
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
            {selected.size === experience.length ? "Ninguno" : "Seleccionar todo"}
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
          <p className="text-xs text-muted">Arrastra para reordenar la línea de tiempo del CV.</p>
        </div>
        <SortableList
          items={experience.map((e) => ({
            id: e.id,
            order: e.sortOrder,
            label: `${e.role} — ${e.company}`,
          }))}
          onReorder={handleReorder}
          renderItem={(item) => (
            <Link
              href="#"
              onClick={(e) => {
                e.preventDefault();
                const exp = experience.find((x) => x.id === item.id);
                if (exp) startEdit(exp);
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
        {experience.map((item) => (
          <article
            key={item.id}
            className={`border border-line bg-bg rounded p-5 ${
              isSelected(item.id) ? "ring-2 ring-accent/50" : ""
            } ${isEditing(item.id) ? "border-accent" : ""}`}
          >
            {isEditing(item.id) ? (
              <EditExperienceForm item={item} onCancel={cancelEdit} />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      className="mt-1.5 h-4 w-4 shrink-0 text-accent border-line rounded focus:ring-accent"
                    />
                    <div>
                      <button
                        type="button"
                        className="font-serif text-lg leading-snug text-ink hover:text-accent hover:underline text-left"
                        onClick={() => startEdit(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            startEdit(item);
                          }
                        }}
                      >
                        {item.role}
                      </button>
                      <p className="mt-1 text-xs tracking-wider text-accent uppercase">
                        {item.company} · {item.period}
                      </p>
                    </div>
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
              </>
            )}
          </article>
        ))}
        {experience.length === 0 ? (
          <p className="border border-line bg-bg rounded p-5 text-sm text-muted">
            Aún no hay entradas de experiencia. Añade la primera arriba.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function EditExperienceForm({ item, onCancel }: { item: Experience; onCancel: () => void }) {
  return (
    <form action={saveExperience} className="space-y-4 border-t border-line pt-4">
      <input type="hidden" name="id" value={String(item.id)} />
      <div className="sm:grid-cols-2 grid gap-4">
        <Field
          label="Período"
          name="period"
          defaultValue={item.period}
          placeholder="2022 — Actualidad"
        />
        <Field label="Orden" name="sortOrder" type="number" defaultValue={item.sortOrder} />
        <Field label="Cargo" name="role" defaultValue={item.role} required />
        <Field label="Empresa / lugar" name="company" defaultValue={item.company} required />
        <div className="sm:col-span-2">
          <TextArea
            label="Logros"
            name="highlights"
            defaultValue={item.highlights.join("\n")}
            rows={4}
            hint="Un logro por línea."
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
