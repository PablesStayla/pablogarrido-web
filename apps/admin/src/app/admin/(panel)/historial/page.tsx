import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { PageHeader } from "@/components/admin/ui";
import { icons } from "@/components/icons";
import { restoreContentVersion } from "@/lib/actions/history";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import {
  changedContentFields,
  isRestorableEvent,
  readableValue,
  type VersionRecord,
} from "@/lib/content-history";
import { adminContentHistory, type ContentVersion } from "@/lib/data";

export const metadata: Metadata = {
  title: "Historial",
  robots: { index: false },
};

const ENTITY_LABELS: Record<string, string> = {
  proyecto: "Proyecto",
  curso: "Curso",
  lección: "Lección",
  plantilla: "Plantilla",
  experiencia: "Experiencia",
  educación: "Formación",
  certificación: "Certificación",
  idioma: "Idioma",
  habilidad: "Habilidad",
  "ajustes del sitio": "Ajustes",
};

function DiffTable({ before, after }: { before: VersionRecord; after: VersionRecord | null }) {
  const fields = changedContentFields(before, after ?? {});
  if (fields.length === 0) {
    return <p className="text-xs text-muted">Sin cambios de contenido registrados.</p>;
  }
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-muted">
          <th className="py-1 pr-3 font-medium">Campo</th>
          <th className="py-1 pr-3 font-medium">Antes</th>
          <th className="py-1 font-medium">Después</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {fields.map((field) => (
          <tr key={field.field} className="align-top">
            <td className="py-2 pr-3 font-medium whitespace-nowrap">{field.field}</td>
            <td className="py-2 pr-3 break-words text-muted">{readableValue(field.before)}</td>
            <td className="py-2 break-words text-accent">{readableValue(field.after)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function VersionCard({ version, back }: { version: ContentVersion; back: string }) {
  const restorable = Boolean(version.before) && isRestorableEvent(version.event);
  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg capitalize">
            {version.action} {ENTITY_LABELS[version.entity] ?? version.entity}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {version.detail || `#${version.id}`} · {formatChileDateTime(version.createdAt)} ·{" "}
            {version.userEmail}
          </p>
        </div>
        {restorable ? (
          <form action={restoreContentVersion}>
            <input type="hidden" name="auditId" value={version.id} />
            <input type="hidden" name="back" value={back} />
            <ConfirmButton
              icon={icons.restore}
              message="¿Restaurar esta versión? Se sobrescribe el contenido actual."
            >
              Restaurar versión
            </ConfirmButton>
          </form>
        ) : null}
      </div>

      {version.before ? (
        <details className="mt-4">
          <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
            {version.after ? "Ver cambios" : "Ver contenido anterior"}
          </summary>
          <div className="mt-3 overflow-x-auto border-t border-line pt-3">
            <DiffTable before={version.before} after={version.after} />
          </div>
        </details>
      ) : null}
    </article>
  );
}

export default async function AdminHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string; id?: string; back?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const entity = params.entity?.trim() || undefined;
  const targetId = Number(params.id) || undefined;
  const back = params.back?.startsWith("/admin") ? params.back : "/admin/historial";
  const versions = await adminContentHistory({ entity, targetId });
  const filtered = Boolean(entity || targetId);

  return (
    <>
      <PageHeader
        title="Historial"
        description="Versiones anteriores del contenido a partir de la auditoría. Puedes restaurar cualquier cambio."
      >
        {filtered ? (
          <Link
            href={back}
            className="inline-flex min-h-11 items-center border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            ← Volver
          </Link>
        ) : null}
      </PageHeader>

      {filtered ? (
        <p className="mb-4 text-xs text-muted">
          Mostrando {versions.length} cambio{versions.length === 1 ? "" : "s"}
          {entity ? ` de ${ENTITY_LABELS[entity] ?? entity}` : ""}
          {targetId ? ` #${targetId}` : ""}.
        </p>
      ) : null}

      <div className="space-y-4">
        {versions.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            Todavía no hay versiones registradas.
          </p>
        ) : (
          versions.map((version) => <VersionCard key={version.id} version={version} back={back} />)
        )}
      </div>
    </>
  );
}
