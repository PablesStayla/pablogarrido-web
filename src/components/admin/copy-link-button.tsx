"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, icons } from "@/components/icons";

/** Copia un enlace público y confirma con texto visible y `aria-live`. */
export function CopyLinkButton({ url, label = "Copiar enlace" }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sin permiso de portapapeles no hay nada que anunciar.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="inline-flex min-h-9 items-center gap-1.5 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Icon path={icons.link} className="size-3.5" />
        {copied ? "Copiado" : label}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Enlace copiado al portapapeles" : ""}
      </span>
    </>
  );
}
