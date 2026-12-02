import type { Metadata } from "next";
import {
  CertificationsSection,
  EducationSection,
  LanguagesSection,
} from "@/components/admin/education-sections";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin-session";
import { adminAllCertifications, adminAllEducation, adminAllLanguages } from "@/lib/data";

export const metadata: Metadata = {
  title: "Formación",
  robots: { index: false },
};

export default async function AdminEducationPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminPage();
  const query = (await searchParams).q ?? "";
  const [education, certifications, languages] = await Promise.all([
    adminAllEducation({ query }),
    adminAllCertifications(),
    adminAllLanguages(),
  ]);

  return (
    <>
      <PageHeader title="Formación" description="Educación, certificaciones e idiomas del CV." />

      <ListToolbar
        query={query}
        placeholder="Buscar en educación por título, institución o nota…"
        clearHref="/admin/educacion"
      />

      <div className="space-y-10">
        <EducationSection items={education} />
        <CertificationsSection items={certifications} />
        <LanguagesSection items={languages} />
      </div>
    </>
  );
}
