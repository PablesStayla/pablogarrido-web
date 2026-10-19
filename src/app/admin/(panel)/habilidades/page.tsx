import type { Metadata } from "next";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field, Flash, PageHeader } from "@/components/admin/ui";
import { saveSkill } from "@/lib/actions/content";
import { adminAllSkills } from "@/lib/data";
import { SkillsListClient } from "./_skills-list-client";

export const metadata: Metadata = {
  title: "Habilidades",
  robots: { index: false },
};

export default async function AdminSkillsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
}) {
  const params = await searchParams;
  const items = await adminAllSkills();

  return (
    <>
      <PageHeader
        title="Habilidades"
        description="Software/herramientas y áreas técnicas que se muestran en el CV."
      >
        <a
          href="/api/admin/export/habilidades"
          className="border px-3 py-1.5 border-line text-xs text-muted hover:border-accent hover:text-accent"
        >
          Exportar CSV
        </a>
      </PageHeader>
      <Flash saved={"saved" in params} deleted={"deleted" in params} error={undefined} />

      <div className="mb-8 border border-line bg-bg rounded p-5">
        <form action={saveSkill} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="kind" value="software" />
          <div className="min-w-48 flex-1">
            <Field label="Nombre" name="name" required />
          </div>
          <SubmitButton variant="ghost">+ Añadir software/herramienta</SubmitButton>
        </form>
        <form action={saveSkill} className="flex flex-wrap items-end gap-3 mt-4">
          <input type="hidden" name="kind" value="area" />
          <div className="min-w-48 flex-1">
            <Field label="Nombre" name="name" required />
          </div>
          <SubmitButton variant="ghost">+ Añadir área técnica</SubmitButton>
        </form>
      </div>

      <SkillsListClient skills={items} />
    </>
  );
}
