import { ImageResponse } from "next/og";
import { getCourseBySlug } from "@/lib/data";
import { FRAUNCES_600 } from "../../../og-font";

/**
 * Imagen Open Graph dinámica para la ficha pública de un curso
 * (`/cursos/[slug]/opengraph-image-<hash>`). Next.js genera la URL y la
 * enlaza en `og:image` solo: la página no debe fijar `openGraph.images`
 * a mano (una URL inventada da 404). Misma identidad visual del sitio: papel
 * cálido, serif Fraunces embebida (satori no soporta woff2) y acento cobre.
 *
 * - `revalidate`: se regenera cada hora (ISR).
 * - Regla de satori: todo `<div>` con más de un hijo lleva `display` explícito.
 */

export const dynamic = "force-dynamic";
export const alt = "Ficha del curso";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function CourseOgImage({ params }: { params?: Promise<{ slug?: string }> }) {
  const resolved = params ? await params : undefined;
  const slug = resolved?.slug;
  const course = slug ? await getCourseBySlug(slug) : null;
  if (!course) {
    return new Response("Curso no encontrado", { status: 404 });
  }

  return new ImageResponse(
    <div
      style={{
        ...size,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#0d1d36",
        padding: "72px 80px",
        backgroundImage: "linear-gradient(135deg, rgba(28,86,174,0.28) 0%, rgba(28,86,174,0) 52%)",
      }}
    >
      {/* encabezado */}
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 44, height: 4, backgroundColor: "#ef5b55" }} />
        <div
          style={{
            fontSize: 26,
            letterSpacing: 6,
            color: "#ef5b55",
            textTransform: "uppercase",
          }}
        >
          Cursos
        </div>
      </div>

      {/* título del curso + resumen */}
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Fraunces",
            fontSize: 64,
            color: "#f7f9fc",
            lineHeight: 1,
          }}
        >
          {course.title}
          <span style={{ color: "#ef5b55" }}>.</span>
        </div>
        <div style={{ fontSize: 28, color: "#a6b6cf", lineHeight: 1.4, maxWidth: 900 }}>
          {course.summary.slice(0, 150) + (course.summary.length > 150 ? "…" : "")}
        </div>
      </div>

      {/* pie */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: "1px solid #213b66",
          paddingTop: 28,
          fontSize: 25,
          color: "#a6b6cf",
        }}
      >
        <div style={{ display: "flex", gap: 32 }}>
          <div>Pablo — Ingeniería Metalúrgica</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: "#f7f9fc" }}>
            {new Intl.NumberFormat("es-CL", {
              style: "currency",
              currency: "CLP",
              maximumFractionDigits: 0,
            }).format(course.priceClp)}
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Fraunces", data: FRAUNCES_600, weight: 600, style: "normal" }],
    },
  );
}
