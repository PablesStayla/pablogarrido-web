import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin-session";
import { adminGlobalSearch } from "@/lib/data";

export const metadata: Metadata = {
  title: "Buscar",
  robots: { index: false },
};

type SearchHit = Awaited<ReturnType<typeof adminGlobalSearch>>[number];

function SearchResults({ query, hits }: { query: string; hits: SearchHit[] }) {
  if (!query) {
    return (
      <p className="border border-line bg-bg p-5 text-sm text-muted">
        Escribe un término para buscar en todo el contenido.
      </p>
    );
  }
  if (hits.length === 0) {
    return (
      <p className="border border-line bg-bg p-5 text-sm text-muted">
        Sin resultados para “{query}”.
      </p>
    );
  }
  return (
    <div className="border border-line bg-bg">
      <p className="border-b border-line px-5 py-3 text-xs text-muted">
        {hits.length} resultado{hits.length === 1 ? "" : "s"} para “{query}”
      </p>
      <ul className="divide-y divide-line">
        {hits.map((hit) => (
          <li key={`${hit.entity}-${hit.href}-${hit.title}`}>
            <Link
              href={hit.href}
              className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4 transition-colors hover:bg-surface"
            >
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="shrink-0 border border-line px-1.5 py-0.5 text-[10px] tracking-wider text-muted uppercase">
                  {hit.entity}
                </span>
                <span className="truncate text-sm font-medium">{hit.title}</span>
              </span>
              <span className="text-xs text-muted">{hit.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function AdminSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminPage();
  const query = ((await searchParams).q ?? "").trim();
  const hits = query ? await adminGlobalSearch(query) : [];

  return (
    <>
      <PageHeader
        title="Buscar"
        description="Resultados en todo el contenido del panel: proyectos, cursos, formación y mensajes."
      />

      <ListToolbar
        query={query}
        placeholder="Buscar en todo el contenido…"
        clearHref="/admin/buscar"
      />

      <SearchResults query={query} hits={hits} />
    </>
  );
}
