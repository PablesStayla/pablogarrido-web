/**
 * Mock de next/cache para Vitest (entorno Node, sin runtime de Next).
 * `unstable_cache` pasa a ser identidad: las funciones se ejecutan directas,
 * lo que preserva el comportamiento de caché solicitado en producción y
 * mantiene los tests deterministas. revalidatePath/revalidateTag son no-op.
 */
export function unstable_cache<T extends (...args: never[]) => unknown>(
  fn: T,
  ..._rest: unknown[]
): T {
  return fn;
}

export function revalidatePath(): void {}
export function revalidateTag(): void {}
export function updateTag(): void {}
