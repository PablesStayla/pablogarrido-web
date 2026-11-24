import { AddToCartCompactButton } from "@/components/cart/add-to-cart";
import type { TemplateRow } from "@/lib/data";
import { markdownExcerpt } from "@/lib/markdown";
import { formatClp } from "@/lib/money";

export function TemplateCard({ template }: { template: TemplateRow }) {
  return (
    <article className="group flex h-full flex-col border border-line p-6 transition-colors hover:border-accent md:p-8">
      <div className="flex items-baseline justify-between gap-2">
        <span className="inline-block rounded border border-line px-2.5 py-0.5 text-[10px] font-medium tracking-[0.15em] text-muted uppercase">
          Plantilla
        </span>
        <span className="text-xs font-medium text-muted">{formatClp(template.priceClp)}</span>
      </div>

      <h3 className="mt-2 font-serif text-xl leading-snug text-balance">{template.title}</h3>

      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
        {markdownExcerpt(template.descriptionMd)}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <AddToCartCompactButton
          item={{
            type: "template",
            id: template.id,
            slug: template.slug,
            title: template.title,
            priceClp: template.priceClp,
          }}
        />
      </div>
    </article>
  );
}
