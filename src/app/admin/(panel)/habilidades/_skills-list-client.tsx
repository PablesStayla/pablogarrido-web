"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SortableList } from "@/components/admin/sortable-list";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { deleteSkill, deleteSkills, reorderSkills, saveSkill } from "@/lib/actions/content";

type Skill = {
  id: number;
  kind: string;
  name: string;
  sortOrder: number;
};

type EditingState = {
  id: number | null;
  kind: string;
  name: string;
  sortOrder: number;
};

export function SkillsListClient({ skills }: { skills: Skill[] }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState<EditingState | null>(null);

  const software = skills.filter((s) => s.kind === "software");
  const areas = skills.filter((s) => s.kind === "area");

  const toggleSelect = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleSelectAll = () => {
    if (selected.size === skills.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(skills.map((s) => s.id)));
    }
  };

  const isSelected = (id: number) => selected.has(id);

  const startEdit = (skill: Skill) => {
    setEditing({
      id: skill.id,
      kind: skill.kind,
      name: skill.name,
      sortOrder: skill.sortOrder,
    });
  };

  const cancelEdit = () => setEditing(null);

  const handleReorder = (orderedIds: number[]) => {
    const formData = new FormData();
    for (let i = 0; i < orderedIds.length; i++) {
      formData.append("id", String(orderedIds[i]));
      formData.append("order", String(i));
    }
    reorderSkills(formData);
  };

  const isEditing = (id: number) => editing?.id === id;

  const renderGroup = (group: {
    kind: string;
    title: string;
    description: string;
    items: Skill[];
  }) => {
    const isEditingGroup = editing && editing.kind === group.kind;
    return (
      <section key={group.kind} className="border border-line bg-bg rounded">
        <header className="border-b border-line px-5 py-4 rounded-t">
          <h2 className="font-serif text-lg">{group.title}</h2>
          <p className="mt-1 text-xs text-muted">{group.description}</p>
        </header>

        {/* Reordenar por arrastrar dentro del grupo */}
        {group.items.length > 0 && (
          <div className="p-4">
            <SortableList
              items={group.items.map((s) => ({
                id: s.id,
                order: s.sortOrder,
                label: s.name,
              }))}
              onReorder={handleReorder}
              renderItem={(item) => (
                <button
                  type="button"
                  className="flex items-center gap-3 text-sm text-left text-ink hover:text-accent hover:underline"
                  onClick={(e) => {
                    e.preventDefault();
                    const s = group.items.find((x) => x.id === item.id);
                    if (s) startEdit(s);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      const s = group.items.find((x) => x.id === item.id);
                      if (s) startEdit(s);
                    }
                  }}
                >
                  <span className="text-accent">{item.label}</span>
                </button>
              )}
            />
          </div>
        )}

        <form
          action={saveSkill}
          className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4"
        >
          <input type="hidden" name="kind" value={group.kind} />
          <div className="min-w-48 flex-1">
            <Field label="Nombre" name="name" required />
          </div>
          <SubmitButton variant="ghost">+ Añadir</SubmitButton>
        </form>

        <ul className="divide-y divide-line">
          {group.items.map((item) => (
            <li
              key={item.id}
              className={`flex items-center justify-between gap-3 px-5 py-3 ${
                isSelected(item.id) ? "ring-2 ring-accent/50" : ""
              } ${isEditingGroup && editing?.id === item.id ? "border-accent" : ""}`}
            >
              {isEditingGroup && editing?.id === item.id ? (
                <EditSkillForm skill={item} onCancel={cancelEdit} />
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent border-line rounded focus:ring-accent"
                    />
                    <button
                      type="button"
                      className="text-sm text-left text-ink hover:text-accent hover:underline"
                      onClick={() => startEdit(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          startEdit(item);
                        }
                      }}
                    >
                      {item.name}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <form action={saveSkill} className="flex items-center gap-1.5">
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="kind" value={item.kind} />
                      <input type="hidden" name="name" value={item.name} />
                      <input
                        type="number"
                        name="sortOrder"
                        defaultValue={item.sortOrder}
                        aria-label="Orden"
                        className="w-16 border border-line bg-bg px-2 py-1 text-xs"
                      />
                      <button
                        type="submit"
                        className="border border-line px-2 py-1 text-xs text-muted hover:border-accent hover:text-accent"
                      >
                        Guardar
                      </button>
                    </form>
                    <form action={deleteSkill}>
                      <input type="hidden" name="id" value={item.id} />
                      <ConfirmButton message={`¿Eliminar “${item.name}”?`} />
                    </form>
                  </div>
                </>
              )}
            </li>
          ))}
          {group.items.length === 0 && (
            <li className="px-5 py-4 text-sm text-muted">Sin elementos.</li>
          )}
        </ul>
      </section>
    );
  };

  return (
    <div className="grid gap-10 lg:grid-cols-2">
      {/* Barra de acciones masivas global */}
      {selected.size > 0 && (
        <div className="border border-line bg-bg rounded p-4 flex items-center justify-between gap-4 col-span-full">
          <div className="flex items-center gap-2 text-sm text-muted">
            {selected.size} seleccionado{selected.size !== 1 ? "s" : ""}
          </div>
          <form action={deleteSkills}>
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
            {selected.size === skills.length ? "Ninguno" : "Seleccionar todo"}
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

      {renderGroup({
        kind: "software",
        title: "Software y herramientas",
        description: "Python, HSC Chemistry, Power BI…",
        items: software,
      })}
      {renderGroup({
        kind: "area",
        title: "Áreas técnicas",
        description: "Flotación, lixiviación SX-EW…",
        items: areas,
      })}
    </div>
  );
}

function EditSkillForm({ skill, onCancel }: { skill: Skill; onCancel: () => void }) {
  return (
    <form action={saveSkill} className="p-4 border-t border-line pt-4 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={String(skill.id)} />
      <input type="hidden" name="kind" value={skill.kind} />
      <div className="sm:col-span-2">
        <Field label="Nombre" name="name" defaultValue={skill.name} required />
      </div>
      <Field label="Orden" name="sortOrder" type="number" defaultValue={skill.sortOrder} />
      <div className="sm:col-span-2 flex items-center gap-3">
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
