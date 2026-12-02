import { ImageResponse } from "next/og";
import { getProjectBySlug } from "@/lib/data";
import { trimMetaDescription } from "@/lib/site";
import { FRAUNCES_600 } from "../../../og-font";

/**
 * Imagen Open Graph dinámica para cada proyecto o simulador (`/proyectos/[slug]`).
 * Sigue la identidad editorial del sitio (papel cálido, Fraunces y acento azul real)
 * y se renderiza bajo demanda para no depender de PostgreSQL en build.
 */
export const dynamic = "force-dynamic";
export const alt = "Ficha técnica del proyecto";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STATUS_LABELS: Record<string, string> = {
  completado: "Completado",
  mvp: "MVP Funcional",
  en_desarrollo: "En desarrollo",
  prototipo: "Prototipo",
};

type OgProject = NonNullable<Awaited<ReturnType<typeof getProjectBySlug>>>;

function OgHeader({ project, statusLabel }: { project: OgProject; statusLabel: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 40, height: 4, backgroundColor: "#2756b8", flexShrink: 0 }} />
        <div
          style={{
            fontSize: 20,
            letterSpacing: 3,
            color: "#2756b8",
            textTransform: "uppercase",
          }}
        >
          {`${project.category} · ${project.year}`}
        </div>
      </div>
      <div
        style={{
          backgroundColor: "rgba(39,86,184,0.10)",
          color: "#2756b8",
          padding: "8px 18px",
          fontSize: 18,
          letterSpacing: 1.5,
          textTransform: "uppercase",
          flexShrink: 0,
          whiteSpace: "nowrap",
        }}
      >
        {statusLabel}
      </div>
    </div>
  );
}

function OgTitleBlock({ titleText, summaryText }: { titleText: string; summaryText: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div
        style={{
          fontFamily: "Fraunces",
          fontSize: 60,
          color: "#0f1a2e",
          lineHeight: 1.1,
          maxWidth: 1020,
        }}
      >
        {`${titleText}.`}
      </div>
      <div style={{ fontSize: 27, color: "#5b6577", lineHeight: 1.42, maxWidth: 980 }}>
        {summaryText}
      </div>
    </div>
  );
}

function OgFooter({ tags }: { tags: string[] }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderTop: "1px solid #dde3ec",
        paddingTop: 26,
        fontSize: 23,
        color: "#5b6577",
      }}
    >
      <div style={{ display: "flex", gap: 18 }}>
        <div style={{ color: "#0f1a2e", fontWeight: 600 }}>Pablo Garrido</div>
        <div>Ingeniero Civil Metalúrgico</div>
      </div>
      <div style={{ fontSize: 21, color: "#2756b8" }}>{tags.slice(0, 3).join(" · ")}</div>
    </div>
  );
}

function OgCard({ project }: { project: OgProject }) {
  const statusLabel = STATUS_LABELS[project.developmentStatus] ?? "Proyecto";
  const titleText = trimMetaDescription(project.title, 68);
  const summaryText = trimMetaDescription(project.summary, 148);

  return (
    <div
      style={{
        ...size,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#f8f9fb",
        padding: "68px 80px",
        backgroundImage: "linear-gradient(135deg, rgba(39,86,184,0.06) 0%, rgba(39,86,184,0) 45%)",
      }}
    >
      <OgHeader project={project} statusLabel={statusLabel} />
      <OgTitleBlock titleText={titleText} summaryText={summaryText} />
      <OgFooter tags={project.tags} />
    </div>
  );
}

export default async function ProjectOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) {
    return new Response("Proyecto no encontrado", { status: 404 });
  }

  return new ImageResponse(<OgCard project={project} />, {
    ...size,
    fonts: [{ name: "Fraunces", data: FRAUNCES_600, weight: 600, style: "normal" }],
  });
}
