/** Esqueleto de carga compartido por las páginas que consultan datos en el servidor. */
export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-5xl animate-pulse px-6 py-20 md:py-28"
      role="status"
    >
      <span className="sr-only">Cargando contenido…</span>
      <div className="h-3 w-24 bg-surface" />
      <div className="mt-5 h-12 w-56 bg-surface" />
      <div className="mt-6 h-4 w-full max-w-2xl bg-surface" />
      <div className="mt-16 grid gap-6 border-t border-line pt-16 md:grid-cols-2">
        {Array.from({ length: cards }, (_, index) => `skeleton-${index}`).map((slot) => (
          <div key={slot} className="h-64 border border-line bg-surface" />
        ))}
      </div>
    </div>
  );
}
