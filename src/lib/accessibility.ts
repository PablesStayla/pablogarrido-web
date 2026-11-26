// Preferencias de accesibilidad del visitante: tamaño de texto y reducción de movimiento.
// Se guardan en localStorage y se aplican antes de hidratar React (script anti-parpadeo).

export const TEXT_SIZE_STORAGE_KEY = "pegm-text-size";
export const MOTION_STORAGE_KEY = "pegm-reduce-motion";
export const A11Y_CHANGE_EVENT = "pegm:a11y-change";

export const TEXT_SIZES = ["normal", "large", "xlarge"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

/** Escala del `font-size` raíz; Tailwind usa rem, así que todo el sitio escala. */
export const TEXT_SIZE_SCALE: Record<TextSize, string> = {
  normal: "100%",
  large: "112.5%",
  xlarge: "125%",
};

export function parseTextSize(raw: string | null | undefined): TextSize {
  const value = raw?.trim();
  return TEXT_SIZES.find((size) => size === value) ?? "normal";
}

/**
 * `true` = el visitante pidió reducir movimiento (además de la preferencia del sistema).
 * `false` = no hay override; se sigue la preferencia del sistema.
 */
export function parseReduceMotion(raw: string | null | undefined): boolean {
  return raw?.trim() === "on";
}

/**
 * Script inline para `<head>`: aplica la escala de texto y el modo de movimiento guardados.
 * Cada lectura de localStorage va en su propio try/catch para no bloquear la página.
 * Solo claves propias de la escala: «constructor» o «__proto__» no cuentan como tamaño.
 */
export function buildAccessibilityInitScript(): string {
  return `(function(){var d=document.documentElement;var s="normal";var m=null;try{var t=localStorage.getItem("${TEXT_SIZE_STORAGE_KEY}");if(typeof t==="string")s=t.trim();}catch(e){}try{var r=localStorage.getItem("${MOTION_STORAGE_KEY}");if(typeof r==="string")m=r.trim();}catch(e){}var scale=${JSON.stringify(TEXT_SIZE_SCALE)};if(!Object.prototype.hasOwnProperty.call(scale,s))s="normal";d.dataset.textSize=s;d.style.fontSize=scale[s];if(m==="on")d.dataset.motion="reduce";})();`;
}

export function readStoredTextSize(): TextSize {
  if (typeof window === "undefined") return "normal";
  try {
    return parseTextSize(window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY));
  } catch {
    return "normal";
  }
}

export function readStoredReduceMotion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return parseReduceMotion(window.localStorage.getItem(MOTION_STORAGE_KEY));
  } catch {
    return false;
  }
}

/** Aplica la preferencia al documento. `reduceMotion: false` quita el override. */
export function applyAccessibilityToDocument(textSize: TextSize, reduceMotion: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.textSize = textSize;
  root.style.fontSize = TEXT_SIZE_SCALE[textSize];
  if (reduceMotion) root.dataset.motion = "reduce";
  else delete root.dataset.motion;
}

function persist(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Almacenamiento no disponible: la preferencia dura solo mientras la página esté abierta.
  }
}

export function persistTextSize(textSize: TextSize): void {
  persist(TEXT_SIZE_STORAGE_KEY, textSize);
  applyAccessibilityToDocument(textSize, readStoredReduceMotion());
  window.dispatchEvent(new CustomEvent(A11Y_CHANGE_EVENT));
}

export function persistReduceMotion(reduceMotion: boolean): void {
  persist(MOTION_STORAGE_KEY, reduceMotion ? "on" : "");
  applyAccessibilityToDocument(readStoredTextSize(), reduceMotion);
  window.dispatchEvent(new CustomEvent(A11Y_CHANGE_EVENT));
}
