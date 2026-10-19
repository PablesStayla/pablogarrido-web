import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { deleteMessage, toggleMessageRead } from "@/lib/actions/messages";
import { adminAllMessages } from "@/lib/data";
import { MessagesListClient } from "./_messages-list-client";

export const metadata: Metadata = {
  title: "Mensajes",
  robots: { index: false },
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter } = await searchParams;
  const all = await adminAllMessages();
  const messages = filter === "unread" ? all.filter((m) => !m.read) : all;
  const unreadCount = all.filter((m) => !m.read).length;

  return (
    <>
      <PageHeader
        title="Mensajes"
        description="Los mensajes enviados desde el formulario de contacto del sitio."
      >
        <div className="flex flex-wrap gap-2 text-xs">
          <Link
            href="/admin/mensajes"
            className={`border px-3 py-1.5 ${
              filter !== "unread"
                ? "border-accent text-accent"
                : "border-line text-muted hover:border-accent"
            }`}
          >
            Todos ({all.length})
          </Link>
          <Link
            href="/admin/mensajes?filter=unread"
            className={`border px-3 py-1.5 ${
              filter === "unread"
                ? "border-accent text-accent"
                : "border-line text-muted hover:border-accent"
            }`}
          >
            Sin leer ({unreadCount})
          </Link>
          <a
            href="/api/admin/export/messages"
            className="border px-3 py-1.5 border-line text-muted hover:border-accent hover:text-accent"
          >
            Exportar CSV
          </a>
        </div>
      </PageHeader>

      <div className="space-y-4">
        {messages.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            No hay mensajes {filter === "unread" ? "sin leer" : ""}.
          </p>
        ) : (
          <MessagesListClient messages={messages} formatDate={formatDate} />
        )}
      </div>
    </>
  );
}
