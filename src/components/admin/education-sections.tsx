import { ConfirmButton } from "@/components/admin/confirm-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field } from "@/components/admin/ui";
import {
  deleteCertification,
  deleteEducation,
  saveCertification,
  saveEducation,
} from "@/lib/actions/experience";
import { deleteLanguage, saveLanguage } from "@/lib/actions/skills";

type EducationItem = {
  id: number;
  degree: string;
  school: string;
  period: string;
  note: string;
  sortOrder: number;
};
type CertificationItem = { id: number; name: string; sortOrder: number };
type LanguageItem = { id: number; name: string; level: string };

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-line bg-bg">
      <header className="border-b border-line px-5 py-4">
        <h2 className="font-serif text-lg">{title}</h2>
        <p className="mt-1 text-xs text-muted">{description}</p>
      </header>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

function Row({
  title,
  subtitle,
  children,
  form,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  form: React.ReactNode;
}) {
  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
        </div>
        {children}
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
          Editar
        </summary>
        <div className="mt-3 border-t border-line pt-3">{form}</div>
      </details>
    </div>
  );
}

/** Desplegable «+ Añadir …» con el formulario de alta de cada sección. */
function AddDetails({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="px-5 py-4">
      <summary className="cursor-pointer text-sm font-medium select-none">{label}</summary>
      {children}
    </details>
  );
}

function DeleteForm({
  action,
  id,
  label,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: number;
  label: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <ConfirmButton message={`¿Eliminar “${label}”?`} />
    </form>
  );
}

/** Valores del formulario de alta: sin id ni textos, orden 0. */
const NEW_EDUCATION: Partial<EducationItem> = { sortOrder: 0 };
const NEW_CERTIFICATION: Partial<CertificationItem> = { sortOrder: 0 };
const NEW_LANGUAGE: Partial<LanguageItem> = {};

function EducationFields({ item, submit }: { item?: EducationItem; submit: string }) {
  const v = item ?? NEW_EDUCATION;
  return (
    <>
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <Field
        label="Período"
        name="period"
        placeholder={item ? undefined : "2012 — 2017"}
        defaultValue={v.period}
      />
      <Field label="Orden" name="sortOrder" type="number" defaultValue={v.sortOrder} />
      <div className="sm:col-span-2">
        <Field label="Título" name="degree" defaultValue={v.degree} required />
      </div>
      <Field label="Institución" name="school" defaultValue={v.school} />
      <Field label="Nota (opcional)" name="note" defaultValue={v.note} />
      <div className="sm:col-span-2">
        <SubmitButton>{submit}</SubmitButton>
      </div>
    </>
  );
}

export function EducationSection({ items }: { items: EducationItem[] }) {
  return (
    <Section title="Educación" description="Títulos, diplomados y programas académicos.">
      <AddDetails label="+ Añadir educación">
        <form action={saveEducation} className="mt-4 grid gap-4 sm:grid-cols-2">
          <EducationFields submit="Crear entrada" />
        </form>
      </AddDetails>

      {items.map((item) => (
        <Row
          key={item.id}
          title={item.degree}
          subtitle={`${item.school} · ${item.period}${item.note ? ` · ${item.note}` : ""}`}
          form={
            <form action={saveEducation} className="grid gap-4 sm:grid-cols-2">
              <EducationFields item={item} submit="Guardar cambios" />
            </form>
          }
        >
          <DeleteForm action={deleteEducation} id={item.id} label={item.degree} />
        </Row>
      ))}
    </Section>
  );
}

function CertificationFields({ item, submit }: { item?: CertificationItem; submit: string }) {
  const v = item ?? NEW_CERTIFICATION;
  return (
    <>
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <div className="min-w-64 flex-1">
        <Field label="Nombre" name="name" defaultValue={v.name} required />
      </div>
      <Field label="Orden" name="sortOrder" type="number" defaultValue={v.sortOrder} />
      <SubmitButton>{submit}</SubmitButton>
    </>
  );
}

export function CertificationsSection({ items }: { items: CertificationItem[] }) {
  return (
    <Section title="Certificaciones y cursos" description="Listado simple de certificados.">
      <AddDetails label="+ Añadir certificación">
        <form action={saveCertification} className="mt-4 flex flex-wrap items-end gap-3">
          <CertificationFields submit="Crear" />
        </form>
      </AddDetails>

      {items.map((item) => (
        <Row
          key={item.id}
          title={item.name}
          form={
            <form action={saveCertification} className="flex flex-wrap items-end gap-3">
              <CertificationFields item={item} submit="Guardar" />
            </form>
          }
        >
          <DeleteForm action={deleteCertification} id={item.id} label={item.name} />
        </Row>
      ))}
    </Section>
  );
}

function LanguageFields({ item, submit }: { item?: LanguageItem; submit: string }) {
  const v = item ?? NEW_LANGUAGE;
  return (
    <>
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <div className="min-w-48 flex-1">
        <Field label="Idioma" name="name" defaultValue={v.name} required />
      </div>
      <div className="min-w-48 flex-1">
        <Field
          label="Nivel"
          name="level"
          placeholder={item ? undefined : "Avanzado (C1)"}
          defaultValue={v.level}
        />
      </div>
      <SubmitButton>{submit}</SubmitButton>
    </>
  );
}

export function LanguagesSection({ items }: { items: LanguageItem[] }) {
  return (
    <Section title="Idiomas" description="Idiomas con su nivel.">
      <AddDetails label="+ Añadir idioma">
        <form action={saveLanguage} className="mt-4 flex flex-wrap items-end gap-3">
          <LanguageFields submit="Crear" />
        </form>
      </AddDetails>

      {items.map((item) => (
        <Row
          key={item.id}
          title={item.name}
          subtitle={item.level}
          form={
            <form action={saveLanguage} className="flex flex-wrap items-end gap-3">
              <LanguageFields item={item} submit="Guardar" />
            </form>
          }
        >
          <DeleteForm action={deleteLanguage} id={item.id} label={item.name} />
        </Row>
      ))}
    </Section>
  );
}
