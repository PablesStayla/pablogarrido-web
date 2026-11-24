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

function VersionRestoreForm({ id, back }: { id: number; back: string }) {
  return (
    <form action={restoreContentVersion}>
      <input type="hidden" name="auditId" value={id} />
      <input type="hidden" name="back" value={back} />
      <ConfirmButton
        icon={icons.restore}
        message="¿Restaurar esta versión? Se sobrescribe el contenido actual."
      >
        Restaurar versión
      </ConfirmButton>
    </form>
  );
}

function VersionDiffDetails({ version }: { version: ContentVersion }) {
  if (!version.before) return null;
  const label = version.after ? "Ver cambios" : "Ver contenido anterior";
  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
        {label}
      </summary>
      <div className="mt-3 overflow-x-auto border-t border-line pt-3">
        <DiffTable before={version.before} after={version.after} />
      </div>
    </details>
  );
}

function VersionCard({ version, back }: { version: ContentVersion; back: string }) {
  const restorable = Boolean(version.before) && isRestorableEvent(version.event);
  const entityTitle = ENTITY_LABELS[version.entity] ?? version.entity;
  const detailText = version.detail || `#${version.id}`;

  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg capitalize">
            {version.action} {entityTitle}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {detailText} · {formatChileDateTime(version.createdAt)} · {version.userEmail}
          </p>
        </div>
        {restorable ? <VersionRestoreForm id={version.id} back={back} /> : null}
      </div>
      <VersionDiffDetails version={version} />
    </article>
  );
}

type HistoryParams = { entity?: string; id?: string; back?: string };

function parsePositiveId(raw: string | undefined): number | undefined {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function parseBackUrl(raw: string | undefined): string {
  return raw?.startsWith("/admin") ? raw : "/admin/historial";
}

function parseHistoryFilter(params: HistoryParams) {
  const trimmed = params.entity ? params.entity.trim() : "";
  const entity = trimmed || undefined;
  const targetId = parsePositiveId(params.id);
  const back = parseBackUrl(params.back);
  return { entity, targetId, back, filtered: Boolean(entity || targetId) };
}

function HistoryFilterSummary({
  count,
  entity,
  targetId,
}: {
  count: number;
  entity?: string;
  targetId?: number;
}) {
  const plural = count === 1 ? "" : "s";
  const entitySuffix = entity ? ` de ${ENTITY_LABELS[entity] ?? entity}` : "";
  const idSuffix = targetId ? ` #${targetId}` : "";
  return (
    <p className="mb-4 text-xs text-muted">
      Mostrando {count} cambio{plural}
      {entitySuffix}
      {idSuffix}.
    </p>
  );
}

export default async function AdminHistoryPage({
  searchParams,
}: {
  searchParams: Promise<HistoryParams>;
}) {
  await requireAdminPage();
  const filter = parseHistoryFilter(await searchParams);
  const versions = await adminContentHistory({
    entity: filter.entity,
    targetId: filter.targetId,
  });

  return (
    <>
      <PageHeader
        title="Historial"
        description="Versiones anteriores del contenido a partir de la auditoría. Puedes restaurar cualquier cambio."
      >
        {filter.filtered ? (
          <Link
            href={filter.back}
            className="inline-flex min-h-11 items-center border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            ← Volver
          </Link>
        ) : null}
      </PageHeader>

      {filter.filtered ? (
        <HistoryFilterSummary
          count={versions.length}
          entity={filter.entity}
          targetId={filter.targetId}
        />
      ) : null}

      <div className="space-y-4">
        {versions.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            Todavía no hay versiones registradas.
          </p>
        ) : (
          versions.map((version) => (
            <VersionCard key={version.id} version={version} back={filter.back} />
          ))
        )}
      </div>
    </>
  );
}
