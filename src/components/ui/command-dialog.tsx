"use client";

import {
  createContext,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon, icons } from "@/components/icons";

export type IndexedGroup<T> = {
  heading: string;
  entries: { item: T; index: number }[];
};

/** Agrupa elementos consecutivos por `group` preservando su índice plano para navegación por teclado. */
export function groupIndexedItems<T extends { group: string }>(items: T[]): IndexedGroup<T>[] {
  const groups: IndexedGroup<T>[] = [];
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    const current = groups.at(-1);
    if (current && current.heading === item.group) {
      current.entries.push({ item, index });
    } else {
      groups.push({ heading: item.group, entries: [{ item, index }] });
    }
  }
  return groups;
}

type CommandDialogContextValue = {
  activeIndex: number;
  setActiveIndex: (index: number) => void;
  close: () => void;
  handleInputKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  listRef: RefObject<HTMLUListElement | null>;
};

const CommandDialogContext = createContext<CommandDialogContextValue | null>(null);

function useCommandDialog(): CommandDialogContextValue {
  const ctx = use(CommandDialogContext);
  if (!ctx) throw new Error("CommandDialog.* debe usarse dentro de CommandDialog.Root");
  return ctx;
}

function syncDialogElement(dialog: HTMLDialogElement | null, open: boolean): void {
  if (!dialog || open === dialog.open) return;
  if (open) dialog.showModal();
  else dialog.close();
}

function useDialogSync(dialogRef: RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    syncDialogElement(dialogRef.current, open);
  }, [dialogRef, open]);
}

function CommandDialogRoot({
  open,
  onOpenChange,
  label,
  itemCount,
  onSelectIndex,
  resetKey,
  dialogProps,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  itemCount: number;
  onSelectIndex: (index: number) => void;
  resetKey?: string;
  dialogProps?: Record<string, string>;
  children: ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useDialogSync(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: resetKey reinicia el cursor al cambiar la consulta
  useEffect(() => {
    setActiveIndex(0);
  }, [resetKey]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const close = useCallback(() => {
    if (dialogRef.current?.open) dialogRef.current.close();
    onOpenChange(false);
  }, [onOpenChange]);

  const handleInputKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, Math.max(0, itemCount - 1)));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((index) => Math.max(index - 1, 0));
      } else if (event.key === "Enter" && itemCount > 0) {
        event.preventDefault();
        onSelectIndex(activeIndex);
      }
    },
    [itemCount, onSelectIndex, activeIndex],
  );

  const value = useMemo<CommandDialogContextValue>(
    () => ({ activeIndex, setActiveIndex, close, handleInputKeyDown, inputRef, listRef }),
    [activeIndex, close, handleInputKeyDown],
  );

  return (
    <CommandDialogContext value={value}>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: el cierre por teclado lo da el dialog nativo (ESC). */}
      <dialog
        ref={dialogRef}
        aria-label={label}
        onClose={() => onOpenChange(false)}
        onCancel={() => onOpenChange(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) onOpenChange(false);
        }}
        className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
        {...dialogProps}
      >
        {open ? (
          <div className="flex items-start justify-center px-4 pt-[12vh]">
            <div className="w-full max-w-lg border border-line bg-bg shadow-xl">{children}</div>
          </div>
        ) : null}
      </dialog>
    </CommandDialogContext>
  );
}

function CommandDialogInput({
  value,
  onValueChange,
  placeholder,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
}) {
  const { inputRef, handleInputKeyDown } = useCommandDialog();
  return (
    <div className="flex items-center gap-3 border-b border-line px-4">
      <Icon path={icons.search} className="size-4 shrink-0 text-muted" />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={handleInputKeyDown}
        placeholder={placeholder}
        className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      />
      <kbd className="hidden border border-line px-1.5 py-0.5 text-[10px] text-muted sm:block">
        ESC
      </kbd>
    </div>
  );
}

function CommandDialogList({
  empty,
  isEmpty,
  maxHeightClass = "max-h-80",
  children,
}: {
  empty: string;
  isEmpty: boolean;
  maxHeightClass?: string;
  children: ReactNode;
}) {
  const { listRef } = useCommandDialog();
  return (
    <ul ref={listRef} className={`${maxHeightClass} overflow-y-auto p-2`}>
      {isEmpty ? <li className="px-3 py-6 text-center text-sm text-muted">{empty}</li> : children}
    </ul>
  );
}

function CommandDialogGroup({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <li>
      <p className="px-3 pt-3 pb-1 text-[10px] font-medium tracking-[0.18em] text-muted uppercase">
        {heading}
      </p>
      <ul>{children}</ul>
    </li>
  );
}

function CommandDialogItem({
  index,
  onSelect,
  badge,
  children,
}: {
  index: number;
  onSelect: () => void;
  badge?: number;
  children: ReactNode;
}) {
  const { activeIndex, setActiveIndex } = useCommandDialog();
  const active = activeIndex === index;
  return (
    <li>
      <button
        type="button"
        data-index={index}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={onSelect}
        className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm ${
          active ? "bg-surface text-ink" : "text-muted"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{children}</span>
          {badge ? (
            <span className="rounded-full bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
              {badge}
            </span>
          ) : null}
        </span>
        {active ? <Icon path={icons.arrowRight} className="size-3.5 shrink-0 text-accent" /> : null}
      </button>
    </li>
  );
}

/** Primitiva compuesta de paleta de comandos compartida entre web y admin. */
export const CommandDialog = {
  Root: CommandDialogRoot,
  Input: CommandDialogInput,
  List: CommandDialogList,
  Group: CommandDialogGroup,
  Item: CommandDialogItem,
};
