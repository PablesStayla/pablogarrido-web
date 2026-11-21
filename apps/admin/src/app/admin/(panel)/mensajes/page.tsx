import type { Metadata } from "next";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { deleteMessage, toggleMessageRead } from "@/lib/actions/messages";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import { adminAllMessages } from "@/lib/data";

export const metadata: Metadata = {
  title: "Mensajes",
  robots: { index: false },
};

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string }>;
}) {
  await requireAdminPage();
  const { filter, q } = await searchParams;
  const query = q ?? "";
  const [all, matches] = await Promise.all([adminAllMessages(), adminAllMessages({ query })]);
  const messages = filter === "unread" ? matches.filter((m) => !m.read) : matches;
  const unreadCount = all.filter((m) => !m.read).length;
  const qs = (extra: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({ q: query || undefined, ...extra })) {
      if (value) search.set(key, value);
    }
    const text = search.toString();
    return text ? `?${text}` : "";
  };

  return (
    <>
      <PageHeader
        title="Mensajes"
        description="Los mensajes enviados desde el formulario de contacto del sitio."
      />

      <ListToolbar
        query={query}
        placeholder="Buscar por nombre, correo o texto…"
        hidden={{ filter: filter === "unread" ? "unread" : undefined }}
        clearHref={`/admin/mensajes${filter === "unread" ? "?filter=unread" : ""}`}
        filters={[
          {
            label: `Todos (${all.length})`,
            href: `/admin/mensajes${qs({ filter: undefined })}`,
            active: filter !== "unread",
          },
          {
            label: `Sin leer (${unreadCount})`,
            href: `/admin/mensajes${qs({ filter: "unread" })}`,
            active: filter === "unread",
          },
        ]}
      />

      <div className="space-y-4">
        {messages.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            {query
              ? `No hay mensajes que coincidan con “${query}”.`
              : `No hay mensajes ${filter === "unread" ? "sin leer" : ""}.`}
          </p>
        ) : (
          messages.map((message) => (
            <article
              key={message.id}
              className={`border bg-bg p-5 ${message.read ? "border-line" : "border-accent/50"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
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
                <p className="text-xs text-muted">{formatChileDateTime(message.createdAt)}</p>
              </div>

              <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-muted">
                {message.body}
              </p>

              <div className="mt-5 flex items-center gap-3">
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
          ))
        )}
      </div>
    </>
  );
}
