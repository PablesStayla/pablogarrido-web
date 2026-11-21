export const THEME_STORAGE_KEY = "theme";
export const THEME_CHANGE_EVENT = "pegm:theme-change";

export type Theme = "light" | "dark";

export function parseStoredTheme(raw: string | null | undefined): Theme | null {
  const value = raw?.trim();
  if (value === "dark" || value === "light") return value;
  return null;
}

export function resolveTheme(storedRaw: string | null | undefined, prefersDark: boolean): Theme {
  return parseStoredTheme(storedRaw) ?? (prefersDark ? "dark" : "light");
}

/**
 * Construye el script inline anti-parpadeo para `<head>` (antes de hidratar React).
 * Aísla la lectura de `localStorage` en su propio `try/catch` para que, incluso en
 * iframes con almacenamiento restringido, siga aplicando la preferencia del sistema.
 */
export function buildThemeInitScript(options: { includeAdminDensity?: boolean } = {}): string {
  const densitySnippet = options.includeAdminDensity
    ? 'try{var s=localStorage.getItem("admin-density");if(typeof s==="string")s=s.trim();if(s==="compact"||s==="comfortable"){d.dataset.density=s;}}catch(e){}'
    : "";
  return `(function(){var d=document.documentElement;var t=null;try{t=localStorage.getItem("${THEME_STORAGE_KEY}");if(typeof t==="string")t=t.trim();}catch(e){}if(t!=="dark"&&t!=="light"){try{t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}catch(e){t="light";}}d.classList.toggle("dark",t==="dark");d.dataset.theme=t;d.style.colorScheme=t;${densitySnippet}})();`;
}

export function readStoredTheme(): Theme | null {
  if (typeof window === "undefined") return null;
  try {
    return parseStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function readSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function readDocumentTheme(): Theme | null {
  if (typeof document === "undefined") return null;
  const datasetTheme = parseStoredTheme(document.documentElement.dataset.theme);
  if (datasetTheme) return datasetTheme;
  return document.documentElement.classList.contains("dark") ? "dark" : null;
}

/**
 * Determina el tema vigente priorizando `localStorage`, luego el estado ya aplicado
 * en `<html>` (útil si `localStorage` está bloqueado) y finalmente el sistema.
 */
export function resolveActiveTheme(): Theme {
  const stored = readStoredTheme();
  if (stored) return stored;
  const fromDom = readDocumentTheme();
  if (fromDom) return fromDom;
  return resolveTheme(null, readSystemPrefersDark());
}

export function applyThemeToDocument(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function persistTheme(theme: Theme): void {
  applyThemeToDocument(theme);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Almacenamiento no disponible: se mantiene el tema en el DOM durante la sesión.
  }
  window.dispatchEvent(new CustomEvent<Theme>(THEME_CHANGE_EVENT, { detail: theme }));
}
