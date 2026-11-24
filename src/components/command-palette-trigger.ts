export type PaletteItem = {
  group: string;
  label: string;
  href: string;
};

export const PALETTE_OPEN_EVENT = "pk:palette:open";
export const PALETTE_PRELOAD_EVENT = "pk:palette:preload";

/** Permite abrir la paleta desde cualquier botón sin arrastrar el bundle del diálogo. */
export function openCommandPalette(): void {
  window.dispatchEvent(new Event(PALETTE_OPEN_EVENT));
}

/** Precarga el chunk de la paleta ante intención del usuario (hover/focus). */
export function preloadCommandPalette(): void {
  window.dispatchEvent(new Event(PALETTE_PRELOAD_EVENT));
}
