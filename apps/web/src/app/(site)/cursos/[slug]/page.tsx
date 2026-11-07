import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getCourseBySlug } from "@/lib/data";
import { renderCourseMarkdown, withoutLeadingTitle } from "@/lib/markdown";
import { pageOpenGraph, SITE_URL } from "@/lib/site";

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

  const canonical = `${SITE_URL}/cursos/${slug}`;
  return {
    title: course.title,
    description: course.summary,
    alternates: { canonical },
    robots: { index: true },
    openGraph: pageOpenGraph(`/cursos/${slug}`, course.title, course.summary),
  };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  if (!course) {
    notFound();
  }

  const canonical = `${SITE_URL}/cursos/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Course",
        name: course.title,
        description: course.summary,
        provider: { "@type": "Organization", name: "Pablo — Ingeniería Metalúrgica" },
        courseCode: course.slug,
        url: canonical,
      },
      {
        "@type": "Offer",
        itemOffered: { "@id": canonical },
        price: course.priceClp,
        priceCurrency: "CLP",
        availability: "https://schema.org/InStock",
        url: canonical,
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "¿Puedo descargar el contenido?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Los materiales de apoyo se descargan desde la plataforma del curso.",
            },
          },
          {
            "@type": "Question",
            name: "¿Hay certificado?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Sí. Al completar el curso se entrega un certificado de aprovechamiento.",
            },
          },
          {
            "@type": "Question",
            name: "¿Cómo accedo tras la compra?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Recibirás el acceso por correo una vez confirmado el pago. Venta disponible próximamente.",
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-20 md:py-28">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-10">
        <div>
          <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">
            Ficha de venta
          </p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight md:text-5xl">{course.title}</h1>
        </div>
        <span
          className={`inline-flex items-center justify-center rounded border px-2.5 py-0.5 text-[10px] font-medium tracking-wider uppercase border-accent/50 text-accent`}
        >
          Publicado
        </span>
      </div>

      <div className="mb-6">
        <span className="text-accent font-bold tracking-tight text-2xl md:text-3xl">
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

      <div className="flex flex-col sm:flex-row gap-4">
        <button
          type="button"
          disabled
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-8 py-3 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed disabled:border-accent/30"
        >
          Comprar curso
        </button>
        <p className="self-start text-xs text-muted">
          Venta disponible próximamente — pago en Fase 3
        </p>
      </div>

      <script
        nonce={nonce}
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD de schema.org generado desde datos del curso
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
    </div>
  );
}
