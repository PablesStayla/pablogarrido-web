import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuditLogTable, buildAuditHref } from "@/components/admin/audit-log-table";

describe("AuditLogTable", () => {
  it("construye URLs de filtro y paginación omitiendo valores por defecto", () => {
    expect(buildAuditHref("", {})).toBe("/admin/auditoria");
    expect(buildAuditHref("", { action: "login" })).toBe("/admin/auditoria?action=login");
    expect(buildAuditHref("login", { page: 2 })).toBe("/admin/auditoria?action=login&page=2");
    expect(buildAuditHref("login", { action: "" })).toBe("/admin/auditoria");
  });

  it("renderiza encabezado, filas y paginación compuesta", () => {
    const html = renderToStaticMarkup(
      <AuditLogTable.Root>
        <AuditLogTable.Frame>
          <AuditLogTable.Table>
            <AuditLogTable.Header />
            <AuditLogTable.Body>
              <AuditLogTable.Row
                entry={{
                  id: 1,
                  createdAt: new Date("2026-05-01T15:00:00.000Z"),
                  userEmail: "admin@ejemplo.cl",
                  action: "update",
                  entity: "proyecto",
                  event: "project.update",
                  detail: null,
                }}
              />
            </AuditLogTable.Body>
          </AuditLogTable.Table>
        </AuditLogTable.Frame>
        <AuditLogTable.Pagination
          page={1}
          pageCount={3}
          prevHref="/admin/auditoria"
          nextHref="/admin/auditoria?page=2"
        />
      </AuditLogTable.Root>,
    );

    expect(html).toContain("Fecha");
    expect(html).toContain("admin@ejemplo.cl");
    expect(html).toContain("proyecto");
    expect(html).toContain("—");
    expect(html).toContain("Página 1 de 3");
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('href="/admin/auditoria?page=2"');
  });

  it("oculta la paginación cuando hay una sola página y muestra estado vacío", () => {
    const html = renderToStaticMarkup(
      <AuditLogTable.Root>
        <AuditLogTable.Frame>
          <AuditLogTable.Empty />
        </AuditLogTable.Frame>
        <AuditLogTable.Pagination
          page={1}
          pageCount={1}
          prevHref="/admin/auditoria"
          nextHref="/admin/auditoria"
        />
      </AuditLogTable.Root>,
    );

    expect(html).toContain("Sin registros.");
    expect(html).not.toContain("Página 1 de 1");
  });
});
