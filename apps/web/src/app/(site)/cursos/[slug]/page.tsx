import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { AddToCartPrimaryButton } from "@/components/cart/add-to-cart";
import { JsonLd } from "@/components/json-ld";
import { getCourseBySlug } from "@/lib/data";
import { renderCourseMarkdown, withoutLeadingTitle } from "@/lib/markdown";
import { buildCourseStructuredData } from "@/lib/seo/structured-data";
import { buildPageMetadata } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
// de una aplicación distinta. Optimizar con invalidación firmada en una etapa posterior.
export const revalidate = 0;

const clp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) {
    notFound();
  }

  return buildPageMetadata({
    path: `/cursos/${slug}`,
    title: course.title,
    description: course.summary,
    robots: { index: true },
    hasRouteOgImage: true,
  });
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [course, reqHeaders] = await Promise.all([getCourseBySlug(slug), headers()]);
  const nonce = reqHeaders.get("x-nonce") ?? undefined;
  if (!course) {
    notFound();
  }

  const jsonLd = buildCourseStructuredData(course);

  return (
    <div className="mx-auto max-w-4xl px-6 py-20 md:py-28">
      <Breadcrumbs
        items={[
          { label: "Inicio", href: "/" },
          { label: "Cursos", href: "/cursos" },
          { label: course.title },
        ]}
      />
      <div className="mb-10 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">
            Ficha de venta
          </p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight md:text-5xl">{course.title}</h1>
        </div>
        <span className="inline-flex items-center justify-center rounded border border-accent/50 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-accent uppercase">
          Publicado
        </span>
      </div>

      <div className="mb-6">
        <span className="text-2xl font-bold tracking-tight text-accent md:text-3xl">
          {clp.format(course.priceClp)}
        </span>
      </div>

      <p className="mb-12 max-w-2xl leading-relaxed text-muted">{course.summary}</p>

      <section
        className="course-prose mb-14 leading-relaxed"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: ficha de venta desde Markdown; renderCourseMarkdown escapa el HTML
        dangerouslySetInnerHTML={{
          __html: renderCourseMarkdown(withoutLeadingTitle(course.landingMd, course.title)),
        }}
      />

      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <AddToCartPrimaryButton
          item={{
            type: "course",
            id: course.id,
            slug: course.slug,
            title: course.title,
            priceClp: course.priceClp,
          }}
        />
        <p className="text-xs text-muted">
          Pago seguro con Mercado Pago — tarjetas y transferencia.
        </p>
      </div>

      <JsonLd data={jsonLd} nonce={nonce} />
    </div>
  );
}
