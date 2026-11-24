import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectItemCard } from "@/components/admin/project-item-card";

describe("ProjectItemCard", () => {
  it("renderiza estado publicado, metadatos destacados, contenido y editor", () => {
    const html = renderToStaticMarkup(
      <ProjectItemCard.Root>
        <ProjectItemCard.Header>
          <ProjectItemCard.Heading title="Simulador CFD">
            <ProjectItemCard.StatusBadge status="published" publishAt={null} />
            <ProjectItemCard.Meta category="Hidrometalurgia" year="2026" featured />
          </ProjectItemCard.Heading>
          <ProjectItemCard.Actions>
            <span>Acción</span>
          </ProjectItemCard.Actions>
        </ProjectItemCard.Header>
        <ProjectItemCard.Content
          summary="Modelo de infiltración capilar."
          updatedAt={new Date("2026-05-01T15:00:00.000Z")}
          publishAt={null}
        />
        <ProjectItemCard.Editor>
          <p>Formulario interno</p>
        </ProjectItemCard.Editor>
      </ProjectItemCard.Root>,
    );

    expect(html).toContain("Simulador CFD");
    expect(html).toContain("Publicado");
    expect(html).toContain("border-accent/50 text-accent");
    expect(html).toContain("Hidrometalurgia · 2026 · ★ destacado");
    expect(html).toContain("Modelo de infiltración capilar.");
    expect(html).toContain("Actualizado el");
    expect(html).toContain("Editar");
    expect(html).toContain("Formulario interno");
  });

  it("distingue visualmente borrador y publicación programada", () => {
    const draftHtml = renderToStaticMarkup(
      <ProjectItemCard.StatusBadge status="draft" publishAt={null} />,
    );
    expect(draftHtml).toContain("Borrador");
    expect(draftHtml).toContain("border-line text-muted");

    const future = new Date(Date.now() + 86_400_000);
    const scheduledHtml = renderToStaticMarkup(
      <ProjectItemCard.StatusBadge status="published" publishAt={future} />,
    );
    expect(scheduledHtml).toContain("Programado");
    expect(scheduledHtml).toContain("border-signal/50 text-signal");
  });
});
