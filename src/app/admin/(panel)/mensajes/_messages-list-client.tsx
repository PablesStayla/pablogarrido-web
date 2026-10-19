"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Icon, icons } from "@/components/icons";
import { deleteMessage, deleteMessages, toggleMessageRead } from "@/lib/actions/messages";

type Message = {
  id: number;
  name: string;
  email: string;
  body: string;
  read: boolean;
  createdAt: Date;
};

type FormatDate = (date: Date) => string;

export function MessagesListClient({
  messages,
  formatDate,
}: {
  messages: Message[];
  formatDate: FormatDate;
}) {
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const toggleSelect = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleSelectAll = () => {
    if (selected.size === messages.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(messages.map((m) => m.id)));
    }
  };

  const isSelected = (id: number) => selected.has(id);

  return (
    <div className="space-y-4">
      {/* Barra de acciones masivas */}
      {selected.size > 0 && (
        <div className="border border-line bg-bg p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            {selected.size} seleccionado{selected.size !== 1 ? "s" : ""}
          </div>
          <form action={deleteMessages}>
            {Array.from(selected).map((id) => (
              <input key={id} type="hidden" name="id" value={String(id)} />
            ))}
            <button
              type="submit"
              className="inline-flex items-center gap-2 border border-line px-4 py-2 text-xs text-accent hover:bg-accent/5 hover:text-accent transition-colors"
            >
              <Icon path={icons.trash} className="size-3.5" />
              Eliminar seleccionados
            </button>
          </form>
          <button
            type="button"
            onClick={toggleSelectAll}
            className="text-xs text-muted hover:text-accent"
          >
            {selected.size === messages.length ? "Ninguno" : "Seleccionar todo"}
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="text-xs text-muted hover:text-accent"
          >
            Cancelar
          </button>
        </div>
      )}

      <div className="space-y-4">
        {messages.map((message) => (
          <article
            key={message.id}
            className={`border bg-bg p-5 ${message.read ? "border-line" : "border-accent/50"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={isSelected(message.id)}
                  onChange={() => toggleSelect(message.id)}
                  className="mt-1.5 h-4 w-4 shrink-0 text-accent border-line rounded focus:ring-accent"
                />
                <div>
                  <Link
                    href={`/admin/mensajes/${message.id}`}
                    className="font-medium hover:text-accent"
                  >
                    {message.name}
                    {!message.read ? (
                      <span className="ml-2 bg-accent/10 px-1.5 py-0.5 text-[10px] tracking-wider text-accent uppercase">
                        nuevo
                      </span>
                    ) : null}
                  </Link>
                  <a
                    href={`mailto:${message.email}`}
                    className="mt-0.5 inline-block text-sm text-accent underline underline-offset-4"
                  >
                    {message.email}
                  </a>
                </div>
              </div>
              <p className="text-xs text-muted">{formatDate(message.createdAt)}</p>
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
        ))}
      </div>
    </div>
  );
}
