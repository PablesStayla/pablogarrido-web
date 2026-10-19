import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { errorText, Flash, PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { deleteMessage, toggleMessageRead } from "@/lib/actions/messages";
import { adminGetMessage } from "@/lib/data";

export const metadata: Metadata = {
  title: "Detalle del mensaje",
  robots: { index: false },
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function AdminMessageDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const messageId = Number(id);
  if (!Number.isInteger(messageId)) notFound();

  const message = await adminGetMessage(messageId);
  if (!message) notFound();

  return (
    <>
      <Link
        href="/admin/mensajes"
        className="text-xs font-medium tracking-wider text-muted uppercase hover:text-accent"
      >
        ← Mensajes
      </Link>

      <div className="mt-4">
        <PageHeader
          title="Mensaje"
          description={`De ${message.name} · ${formatDate(message.createdAt)}`}
        />
      </div>

      <Flash saved={"saved" in query} error={errorText(query.error)} />

      <article className="mt-6 border border-line bg-bg p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-sm font-medium">
              {message.name}
              {!message.read ? (
                <span className="ml-2 bg-accent/10 px-1.5 py-0.5 text-[10px] tracking-wider text-accent uppercase">
                  nuevo
                </span>
              ) : null}
            </p>
            <a
              href={`mailto:${message.email}`}
              className="mt-0.5 inline-block text-sm text-accent underline underline-offset-4"
            >
              {message.email}
            </a>
          </div>
          <p className="text-xs text-muted">{formatDate(message.createdAt)}</p>
        </div>

        <div className="whitespace-pre-line text-sm leading-relaxed text-muted">{message.body}</div>

        <div className="mt-6 flex items-center gap-3">
          <form action={toggleMessageRead}>
            <input type="hidden" name="id" value={message.id} />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
            >
              <Icon path={message.read ? icons.eye : icons.check} className="size-3.5" />
              {message.read ? "Marcar como no leído" : "Marcar como leído"}
            </button>
          </form>
          <form action={deleteMessage}>
            <input type="hidden" name="id" value={message.id} />
            <ConfirmButton message={`¿Eliminar el mensaje de ${message.name}?`} />
          </form>
        </div>
      </article>
    </>
  );
}
