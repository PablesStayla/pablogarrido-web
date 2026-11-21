import type { Metadata } from "next";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { purgeFromTrash, restoreFromTrash } from "@/lib/actions/trash";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import { adminTrash } from "@/lib/data";
import { TRASH_LABELS } from "@/lib/trash";

export const metadata: Metadata = {
  title: "Papelera",
  robots: { index: false },
};

export default async function AdminTrashPage() {
  await requireAdminPage();
  const items = await adminTrash();

  return (
    <>
      <PageHeader
        title="Papelera"
        description="Elementos eliminados del sitio. Puedes restaurarlos o borrarlos definitivamente; mientras estén aquí no se muestran en la web."
      >
        {items.length > 0 ? (
          <p className="text-xs text-muted">{items.length} elemento(s) en la papelera</p>
        ) : null}
      </PageHeader>

      <div className="space-y-4">
        {items.map((item) => (
          <article key={`${item.table}-${item.id}`} className="border border-line bg-bg p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg leading-snug">{item.title}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs tracking-wider text-muted uppercase">
                  <span className="border border-line px-2 py-0.5 text-[10px]">
                    {TRASH_LABELS[item.table]}
                  </span>
                  {item.detail ? <span>{item.detail}</span> : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <form action={restoreFromTrash}>
                  <input type="hidden" name="table" value={item.table} />
                  <input type="hidden" name="id" value={item.id} />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    <Icon path={icons.restore} className="size-3.5" />
                    Restaurar
                  </button>
                </form>
                <form action={purgeFromTrash}>
                  <input type="hidden" name="table" value={item.table} />
                  <input type="hidden" name="id" value={item.id} />
                  <ConfirmButton
                    message={`¿Eliminar “${item.title}” definitivamente? Esta acción no se puede deshacer.`}
                  >
                    Purgar
                  </ConfirmButton>
                </form>
              </div>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <Icon path={icons.clock} className="size-3.5" />
              Eliminado el {formatChileDateTime(item.deletedAt)}
            </p>
          </article>
        ))}
        {items.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            La papelera está vacía. Los elementos que elimines aparecerán aquí.
          </p>
        ) : null}
      </div>
    </>
  );
}
