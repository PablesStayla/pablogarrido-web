import { redirect } from "next/navigation";

/**
 * Helpers de lectura de formularios compartidos por las server actions.
 * Módulo plano a propósito: un archivo "use server" solo puede exportar
 * funciones async, así que los helpers viven aquí y se importan desde él.
 */

export function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export function num(formData: FormData, key: string, fallback = 0): number {
  const value = Number(formData.get(key));
  return Number.isFinite(value) ? value : fallback;
}

export function bool(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true";
}

export function lines(formData: FormData, key: string): string[] {
  return str(formData, key)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function csv(formData: FormData, key: string): string[] {
  return str(formData, key)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function idOrThrow(formData: FormData, backTo: string): number {
  const id = num(formData, "id");
  if (!id) redirect(`${backTo}?error=missing-id`);
  return id;
}
