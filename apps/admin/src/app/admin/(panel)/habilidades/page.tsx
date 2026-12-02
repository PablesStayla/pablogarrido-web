import type { Metadata } from "next";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field, PageHeader } from "@/components/admin/ui";
import { deleteSkill, saveSkill } from "@/lib/actions/skills";
import { requireAdminPage } from "@/lib/admin-session";
import { adminAllSkills } from "@/lib/data";

export const metadata: Metadata = {
  title: "Habilidades",
  robots: { index: false },
};

type Skill = Awaited<ReturnType<typeof adminAllSkills>>[number];

const GROUPS = [
  {
    kind: "software",
    title: "Software y herramientas",
    description: "Python, HSC Chemistry, Power BI…",
  },
  {
    kind: "area",
    title: "Áreas técnicas",
    description: "Flotación, lixiviación SX-EW…",
  },
] as const;

function SkillRow({ item }: { item: Skill }) {
  return (
    <li className="flex items-center justify-between gap-3 px-5 py-3">
      <span className="text-sm">{item.name}</span>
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
    </li>
  );
}

function SkillGroup({ group, items }: { group: (typeof GROUPS)[number]; items: Skill[] }) {
  return (
    <section className="border border-line bg-bg">
      <header className="border-b border-line px-5 py-4">
        <h2 className="font-serif text-lg">{group.title}</h2>
        <p className="mt-1 text-xs text-muted">{group.description}</p>
      </header>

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
        {items.map((item) => (
          <SkillRow key={item.id} item={item} />
        ))}
        {items.length === 0 ? (
          <li className="px-5 py-4 text-sm text-muted">Sin elementos.</li>
        ) : null}
      </ul>
    </section>
  );
}

export default async function AdminSkillsPage() {
  await requireAdminPage();
  const items = await adminAllSkills();

  return (
    <>
      <PageHeader
        title="Habilidades"
        description="Software/herramientas y áreas técnicas que se muestran en el CV."
      />

      <div className="grid gap-10 lg:grid-cols-2">
        {GROUPS.map((group) => (
          <SkillGroup
            key={group.kind}
            group={group}
            items={items.filter((item) => item.kind === group.kind)}
          />
        ))}
      </div>
    </>
  );
}
