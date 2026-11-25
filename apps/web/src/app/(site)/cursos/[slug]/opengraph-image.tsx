import { ImageResponse } from "next/og";
import { getCourseBySlug } from "@/lib/data";
import { FRAUNCES_600 } from "../../../og-font";

/**
 * Imagen Open Graph dinámica para la ficha pública de un curso
 * (`/cursos/[slug]/opengraph-image-<hash>`). Next.js genera la URL y la
 * enlaza en `og:image` solo: la página no debe fijar `openGraph.images`
 * a mano (una URL inventada da 404). Misma identidad visual del sitio: papel
 * cálido, serif Fraunces embebida (satori no soporta woff2) y acento azul real.
 *
 * - `revalidate`: se regenera cada hora (ISR).
 * - Regla de satori: todo `<div>` con más de un hijo lleva `display` explícito.
 */

export const revalidate = 120;
export const alt = "Ficha del curso";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function CourseOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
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
        backgroundColor: "#f8f9fb",
        padding: "72px 80px",
        backgroundImage: "linear-gradient(135deg, rgba(39,86,184,0.06) 0%, rgba(39,86,184,0) 45%)",
      }}
    >
      {/* encabezado */}
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 44, height: 4, backgroundColor: "#2756b8" }} />
        <div
          style={{
            fontSize: 26,
            letterSpacing: 6,
            color: "#2756b8",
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
            color: "#0f1a2e",
            lineHeight: 1,
          }}
        >
          {course.title}
          <span style={{ color: "#d1343a" }}>.</span>
        </div>
        <div style={{ fontSize: 28, color: "#5b6577", lineHeight: 1.4, maxWidth: 900 }}>
          {course.summary.slice(0, 150) + (course.summary.length > 150 ? "…" : "")}
        </div>
      </div>

      {/* pie */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: "1px solid #dde3ec",
          paddingTop: 28,
          fontSize: 25,
          color: "#5b6577",
        }}
      >
        <div style={{ display: "flex", gap: 32 }}>
          <div>Pablo — Ingeniería Metalúrgica</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: "#0f1a2e" }}>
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
