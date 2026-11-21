export default function AdminLoading() {
  return (
    <div aria-busy="true" role="status">
      <span className="sr-only">Cargando contenido…</span>
      <div className="mb-8">
        <div className="admin-skeleton h-4 w-24" />
        <div className="admin-skeleton mt-3 h-9 w-64" />
        <div className="admin-skeleton mt-3 h-4 w-full max-w-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {["uno", "dos", "tres"].map((slot) => (
          <div key={slot} className="border border-line bg-bg p-5">
            <div className="admin-skeleton h-3 w-20" />
            <div className="admin-skeleton mt-4 h-9 w-16" />
          </div>
        ))}
      </div>
      <div className="mt-10 space-y-3">
        {["a", "b", "c", "d"].map((slot) => (
          <div key={slot} className="border border-line bg-bg p-5">
            <div className="admin-skeleton h-4 w-1/2" />
            <div className="admin-skeleton mt-3 h-3 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
