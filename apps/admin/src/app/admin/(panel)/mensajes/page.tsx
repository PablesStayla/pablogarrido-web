import type { Metadata } from "next";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { MessageAiAssist } from "@/components/admin/message-ai-assist";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import {
  deleteMessage,
  deleteReadMessages,
  markAllMessagesRead,
  toggleMessageRead,
} from "@/lib/actions/messages";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import { adminAllMessages } from "@/lib/data";

export const metadata: Metadata = {
  title: "Mensajes",
  robots: { index: false },
};

type MessageRow = Awaited<ReturnType<typeof adminAllMessages>>[number];

function buildMessagesQs(query: string, extra: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: query || undefined, ...extra })) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function MessagesBulkBar({ unreadCount, readCount }: { unreadCount: number; readCount: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {unreadCount > 0 ? (
        <form action={markAllMessagesRead}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3.5 text-xs text-accent transition-colors hover:border-accent"
          >
            <Icon path={icons.check} className="size-3.5" />
            Marcar todos leídos ({unreadCount})
          </button>
        </form>
      ) : null}
      {readCount > 0 ? (
        <form action={deleteReadMessages}>
          <ConfirmButton message={`¿Eliminar definitivamente los ${readCount} mensajes ya leídos?`}>
            Eliminar leídos ({readCount})
          </ConfirmButton>
        </form>
      ) : null}
      <a
        href="/admin/exportar/csv?entity=messages"
        className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.download} className="size-3.5" />
        Exportar CSV
      </a>
    </div>
  );
}

function MessageCard({ message }: { message: MessageRow }) {
  const replySubject = encodeURIComponent(`Re: Contacto de ${message.name} — pablogarrido.cl`);
  return (
    <article className={`border bg-bg p-5 ${message.read ? "border-line" : "border-accent/50"}`}>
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
            href={`mailto:${message.email}?subject=${replySubject}`}
            className="mt-0.5 inline-block text-sm text-accent underline underline-offset-4"
          >
            {message.email}
          </a>
        </div>
        <p className="text-xs text-muted">{formatChileDateTime(message.createdAt)}</p>
      </div>

      <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-muted">{message.body}</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a
          href={`mailto:${message.email}?subject=${replySubject}`}
          className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-xs text-accent transition-colors hover:border-accent"
        >
          <Icon path={icons.send} className="size-3.5" />
          Responder
        </a>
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
      <MessageAiAssist id={message.id} email={message.email} subject={replySubject} />
    </article>
  );
}

function MessagesList({
  messages,
  query,
  unreadOnly,
}: {
  messages: MessageRow[];
  query: string;
  unreadOnly: boolean;
}) {
  if (messages.length === 0) {
    const emptyText = query
      ? `No hay mensajes que coincidan con “${query}”.`
      : unreadOnly
        ? "No hay mensajes sin leer."
        : "No hay mensajes.";
    return <p className="border border-line bg-bg p-5 text-sm text-muted">{emptyText}</p>;
  }
  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <MessageCard key={message.id} message={message} />
      ))}
    </div>
  );
}

function parseMessagesParams(params: { filter?: string; q?: string }) {
  const unreadOnly = params.filter === "unread";
  return {
    query: params.q ?? "",
    unreadOnly,
    hiddenFilter: unreadOnly ? "unread" : undefined,
    clearHref: unreadOnly ? "/admin/mensajes?filter=unread" : "/admin/mensajes",
  };
}

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string }>;
}) {
  await requireAdminPage();
  const { query, unreadOnly, hiddenFilter, clearHref } = parseMessagesParams(await searchParams);
  const [all, matches] = await Promise.all([adminAllMessages(), adminAllMessages({ query })]);
  const messages = unreadOnly ? matches.filter((m) => !m.read) : matches;
  const unreadCount = all.filter((m) => !m.read).length;
  const readCount = all.length - unreadCount;

  return (
    <>
      <PageHeader
        title="Mensajes"
        description="Los mensajes enviados desde el formulario de contacto del sitio."
      >
        <MessagesBulkBar unreadCount={unreadCount} readCount={readCount} />
      </PageHeader>

      <ListToolbar
        query={query}
        placeholder="Buscar por nombre, correo o texto…"
        hidden={{ filter: hiddenFilter }}
        clearHref={clearHref}
        filters={[
          {
            label: `Todos (${all.length})`,
            href: `/admin/mensajes${buildMessagesQs(query, { filter: undefined })}`,
            active: !unreadOnly,
          },
          {
            label: `Sin leer (${unreadCount})`,
            href: `/admin/mensajes${buildMessagesQs(query, { filter: "unread" })}`,
            active: unreadOnly,
          },
        ]}
      />

      <MessagesList messages={messages} query={query} unreadOnly={unreadOnly} />
    </>
  );
}
