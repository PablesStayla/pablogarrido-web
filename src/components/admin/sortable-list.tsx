"use client";

import { useCallback, useState } from "react";

export type SortableItem = {
  id: number;
  order: number;
  label: string;
};

type SortableListProps = {
  items: SortableItem[];
  onReorder: (orderedIds: number[]) => void;
  className?: string;
  emptyMessage?: string;
  renderItem?: (item: SortableItem, index: number, dragging: boolean) => React.ReactNode;
};

export function SortableList({
  items,
  onReorder,
  className = "",
  emptyMessage = "Sin elementos.",
  renderItem,
}: SortableListProps) {
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  const orderedItems = [...items].sort((a, b) => a.order - b.order);

  const handleDragStart = useCallback((e: React.DragEvent, id: number) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(id));
    setTimeout(() => e.currentTarget.classList.add("opacity-50"), 0);
  }, []);

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    e.currentTarget.classList.remove("opacity-50");
    setDraggedId(null);
    setDragOverId(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, id: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverId(id);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverId(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, targetId: number) => {
      e.preventDefault();
      setDraggedId(null);
      setDragOverId(null);

      const dragged = draggedId;
      if (dragged === null || dragged === targetId) return;

      const draggedIndex = orderedItems.findIndex((i) => i.id === dragged);
      const targetIndex = orderedItems.findIndex((i) => i.id === targetId);
      if (draggedIndex === -1 || targetIndex === -1) return;

      const reordered = [...orderedItems];
      const [moved] = reordered.splice(draggedIndex, 1);
      reordered.splice(targetIndex, 0, moved);

      const newOrders = reordered.map((item, index) => ({
        id: item.id,
        order: index,
      }));

      onReorder(newOrders.map((i) => i.id));
    },
    [orderedItems, draggedId, onReorder],
  );

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
    }
  }, []);

  if (items.length === 0) {
    return (
      <div className={`border border-line bg-bg rounded p-5 text-sm text-muted ${className}`}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {orderedItems.map((item, index) => {
        const isDragging = draggedId === item.id;
        const isDragOver = dragOverId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            draggable
            tabIndex={0}
            aria-label={`Reordenar ${item.label}`}
            onDragStart={(e) => handleDragStart(e, item.id)}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => handleDragOver(e, item.id)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, item.id)}
            onKeyDown={handleKeyDown}
            className={`border border-line rounded bg-bg p-3 flex items-center gap-3 cursor-grab active:cursor-grabbing transition-all ${
              isDragging
                ? "border-accent bg-accent/5 opacity-50"
                : isDragOver
                  ? "border-accent/50 bg-accent/5"
                  : "hover:border-accent/50"
            }`}
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded text-xs font-mono text-muted select-none"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            {renderItem ? (
              renderItem(item, index, isDragging)
            ) : (
              <span className="text-sm">{item.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
