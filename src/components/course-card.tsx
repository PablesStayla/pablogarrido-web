import Link from "next/link";
import { AddToCartCompactButton } from "@/components/cart/add-to-cart";
import type { CourseRow } from "@/lib/data";

type CourseCardProps = {
  course: CourseRow;
};

const priceFormatter = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export function CourseCard({ course }: CourseCardProps) {
  const price = priceFormatter.format(course.priceClp);

  return (
    <article
      data-analytics-course={course.id}
      className="group flex h-full flex-col border border-line p-6 transition-colors hover:border-accent md:p-8"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="inline-block border border-line rounded px-2.5 py-0.5 text-[10px] font-medium tracking-[0.15em] text-muted uppercase">
          {course.slug}
        </span>
        <span className="text-xs font-medium text-muted">{price}</span>
      </div>

      <h3 className="mt-2 font-serif text-xl leading-snug text-balance">{course.title}</h3>

      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{course.summary}</p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/cursos/${course.slug}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
        >
          Ver ficha &rarr;
        </Link>
        <AddToCartCompactButton
          item={{
            type: "course",
            id: course.id,
            slug: course.slug,
            title: course.title,
            priceClp: course.priceClp,
          }}
        />
      </div>
    </article>
  );
}
