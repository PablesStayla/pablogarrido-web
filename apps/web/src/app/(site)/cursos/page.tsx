import type { Metadata } from "next";
import { headers } from "next/headers";
import { CourseCard } from "@/components/course-card";
import { JsonLd } from "@/components/json-ld";
import { TemplateCard } from "@/components/template-card";
import { getPublishedCourses, getPublishedTemplates } from "@/lib/data";
import { buildCollectionJsonLd } from "@/lib/seo/structured-data";
import { buildPageMetadata } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
// de una aplicación distinta. Optimizar con invalidación firmada en una etapa posterior.
export const revalidate = 0;

const description =
  "Cursos y plantillas de metalurgia y procesamiento de minerales: flotación, cinética, operación de plantas y herramientas de cálculo técnico.";

export const metadata: Metadata = buildPageMetadata({
  path: "/cursos",
  title: "Cursos y Plantillas",
  description,
});

export default async function CursosPage() {
  const [courses, templates, reqHeaders] = await Promise.all([
    getPublishedCourses(),
    getPublishedTemplates(),
    headers(),
  ]);
  const nonce = reqHeaders.get("x-nonce") ?? undefined;
  const jsonLd = buildCollectionJsonLd(
    {
      path: "/cursos",
      name: "Cursos y Plantillas de Metalurgia — Pablo Garrido",
      description,
      items: courses.map((course) => ({
        name: course.title,
        path: `/cursos/${course.slug}`,
      })),
    },
    [
      { name: "Inicio", path: "/" },
      { name: "Cursos", path: "/cursos" },
    ],
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-20 md:py-28">
      <JsonLd data={jsonLd} nonce={nonce} />
      <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">Catálogo</p>
      <h1 className="mt-4 font-serif text-4xl tracking-tight md:text-6xl">
        Cursos<span className="text-accent">.</span>
      </h1>
      <p className="mt-6 max-w-2xl leading-relaxed text-muted">
        Formación aplicada para la minería y el procesamiento de minerales. Cada curso incluye su
        ficha de venta con temario, precio y lecciones.
      </p>

      <div className="mt-16 grid gap-6 border-t border-line pt-16 md:grid-cols-2">
        {courses.length === 0 ? (
          <p className="mt-6 text-muted">
            Aún no hay cursos publicados. Vuelve pronto para consultar el catálogo.
          </p>
        ) : (
          courses.map((course) => <CourseCard key={course.id} course={course} />)
        )}
      </div>

      {templates.length > 0 ? (
        <section className="mt-20" aria-labelledby="plantillas-titulo">
          <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">
            Descargables
          </p>
          <h2
            id="plantillas-titulo"
            className="mt-4 font-serif text-3xl tracking-tight md:text-4xl"
          >
            Plantillas<span className="text-accent">.</span>
          </h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted">
            Hojas de cálculo y formatos listos para usar en planta, laboratorio y oficina técnica.
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {templates.map((template) => (
              <TemplateCard key={template.id} template={template} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
