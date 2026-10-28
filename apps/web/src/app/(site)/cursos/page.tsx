import type { Metadata } from "next";
import { CourseCard } from "@/components/course-card";
import { getPublishedCourses } from "@/lib/data";
import { pageOpenGraph } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
// de una aplicación distinta. Optimizar con invalidación firmada en una etapa posterior.
export const revalidate = 0;

const description =
  "Cursos de metalurgia y procesamiento de minerales: fundamentos de flotación, cinética y operación de plantas concentradoras.";

export const metadata: Metadata = {
  title: "Cursos",
  alternates: { canonical: "/cursos" },
  description,
  openGraph: pageOpenGraph("/cursos", "Cursos", description),
};

export default async function CursosPage() {
  const courses = await getPublishedCourses();

  return (
    <div className="mx-auto max-w-5xl px-6 py-20 md:py-28">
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
    </div>
  );
}
