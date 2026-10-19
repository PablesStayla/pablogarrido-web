import { beforeEach, describe, expect, it, vi } from "vitest";

// biome-ignore lint/suspicious/noExplicitAny: mocks de DB y server actions en tests

// ── Mocks de dependencias externas ──────────────────────────────────────────

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@/db", () => ({
  getDb: vi.fn(),
}));

vi.mock("@/db/schema", () => {
  const mockTable = (name: string) => ({
    name,
    id: { __table: name },
    title: { __table: name },
    category: { __table: name },
    year: { __table: name },
    summary: { __table: name },
    tags: { __table: name },
    featured: { __table: name },
    sortOrder: { __table: name },
    period: { __table: name },
    role: { __table: name },
    company: { __table: name },
    highlights: { __table: name },
    kind: { __table: name },
    read: { __table: name },
    body: { __table: name },
    createdAt: { __table: name },
    email: { __table: name },
    userEmail: { __table: name },
    action: { __table: name },
    entity: { __table: name },
    detail: { __table: name },
    event: { __table: name },
    _: {},
  });

  return {
    projects: mockTable("projects"),
    experience: mockTable("experience"),
    skills: mockTable("skills"),
    messages: mockTable("messages"),
    eq: vi.fn((col: any, val: any) => ({ __eq: true, col, val })),
    and: vi.fn(),
    desc: vi.fn(),
    asc: vi.fn(),
    count: vi.fn(() => ({ __count: true })),
    max: vi.fn(),
  };
});

vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/lib/audit", () => ({
  audit: vi.fn(),
}));

// ── Importos después de los mocks ───────────────────────────────────────────

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import {
  deleteExperiences,
  deleteProjects,
  deleteSkills,
  reorderExperience,
  reorderProjects,
  reorderSkills,
} from "./content";

const mockDb = vi.mocked(getDb);
const mockReqAdmin = vi.mocked(requireAdminSession);
const mockAudit = vi.mocked(audit);
const mockRevalidate = vi.mocked(revalidatePath);
const mockRedirect = vi.mocked(redirect);

// ── Mock de tabla de DB encadenable ─────────────────────────────────────────

const _createMockTable = () => {
  const chain: any = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    all: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockReturnThis(),
    run: vi.fn().mockResolvedValue(undefined),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockResolvedValue(undefined),
    orderBy: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    distinct: vi.fn().mockReturnThis(),
  };
  return chain;
};

const mockDbInstance = () => {
  const select = vi.fn().mockReturnThis();
  const from = vi.fn().mockReturnThis();
  const where = vi.fn().mockReturnThis();
  const limit = vi.fn().mockReturnThis();
  const all = vi.fn().mockResolvedValue([]);

  const update = vi.fn().mockReturnThis();
  const set = vi.fn().mockReturnThis();

  const del = vi.fn().mockReturnThis();

  const insert = vi.fn().mockReturnThis();
  const values = vi.fn().mockReturnThis();

  const run = vi.fn().mockResolvedValue(undefined);

  const db: any = {
    select,
    from,
    where,
    limit,
    all,
    update,
    set,
    delete: del,
    insert,
    values,
    run,
    orderBy: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    distinct: vi.fn().mockReturnThis(),
    selectDistinct: vi.fn().mockReturnThis(),
  };

  return { db, select, from, where, all, update, set, del, insert, values, run };
};

beforeEach(() => {
  vi.resetAllMocks();
  mockReqAdmin.mockResolvedValue({
    email: "admin@pablo.cl",
    name: "Admin",
    epoch: 1,
  });
});

// ── reorderProjects ─────────────────────────────────────────────────────────

describe("reorderProjects", () => {
  it("actualiza el sortOrder de cada proyecto en el orden recibido", async () => {
    const { db, update, set, where, run } = mockDbInstance();
    mockDb.mockResolvedValue(db as any);

    const formData = new FormData();
    formData.append("id", "10");
    formData.append("id", "5");
    formData.append("id", "2");
    formData.append("order", "0");
    formData.append("order", "1");
    formData.append("order", "2");

    await reorderProjects(formData);

    expect(mockReqAdmin).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(3);
    expect(mockAudit).toHaveBeenCalledWith({
      userEmail: "admin@pablo.cl",
      action: "reordenó",
      entity: "proyectos",
      detail: "3 elementos",
      event: "content.reorder_projects",
    });
    expect(mockRevalidate).toHaveBeenCalledWith("/admin/proyectos");
    expect(mockRedirect).toHaveBeenCalledWith("/admin/proyectos?saved=1");
  });

  it("redirige si no hay ids válidos", async () => {
    const formData = new FormData();
    await reorderProjects(formData);
    expect(mockRedirect).toHaveBeenCalledWith("/admin/proyectos");
  });
});

// ── reorderExperience ───────────────────────────────────────────────────────

describe("reorderExperience", () => {
  it("actualiza el sortOrder de cada experiencia en el orden recibido", async () => {
    const { db, update, set, where, run } = mockDbInstance();
    mockDb.mockResolvedValue(db as any);

    const formData = new FormData();
    formData.append("id", "7");
    formData.append("id", "3");
    formData.append("order", "0");
    formData.append("order", "1");

    await reorderExperience(formData);

    expect(update).toHaveBeenCalledTimes(2);
    expect(mockAudit).toHaveBeenCalledWith({
      userEmail: "admin@pablo.cl",
      action: "reordenó",
      entity: "experiencia",
      detail: "2 elementos",
      event: "content.reorder_experience",
    });
    expect(mockRedirect).toHaveBeenCalledWith("/admin/experiencia?saved=1");
  });

  it("redirige si no hay ids", async () => {
    const formData = new FormData();
    await reorderExperience(formData);
    expect(mockRedirect).toHaveBeenCalledWith("/admin/experiencia");
  });
});

// ── reorderSkills ───────────────────────────────────────────────────────────

describe("reorderSkills", () => {
  it("actualiza el sortOrder de cada habilidad en el orden recibido", async () => {
    const { db, update, set, where, run } = mockDbInstance();
    mockDb.mockResolvedValue(db as any);

    const formData = new FormData();
    formData.append("id", "1");
    formData.append("id", "2");
    formData.append("id", "3");
    formData.append("order", "2");
    formData.append("order", "0");
    formData.append("order", "1");

    await reorderSkills(formData);

    expect(update).toHaveBeenCalledTimes(3);
    expect(mockAudit).toHaveBeenCalledWith({
      userEmail: "admin@pablo.cl",
      action: "reordenó",
      entity: "habilidades",
      detail: "3 elementos",
      event: "content.reorder_skills",
    });
    expect(mockRedirect).toHaveBeenCalledWith("/admin/habilidades?saved=1");
  });
});

// ── deleteProjects (bulk delete) ────────────────────────────────────────────

describe("deleteProjects (bulk)", () => {
  it("elimina varios proyectos y registra auditoría por cada uno", async () => {
    const { db, select, from, where, all, del, run } = mockDbInstance();
    mockDb.mockResolvedValue(db as any);

    const formData = new FormData();
    formData.append("id", "100");
    formData.append("id", "101");
    formData.append("id", "102");

    await deleteProjects(formData);

    expect(mockReqAdmin).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledTimes(3);
    expect(mockAudit).toHaveBeenCalledTimes(3);
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "admin@pablo.cl",
        action: "eliminó (masivo)",
        entity: "proyecto",
        event: "content.delete_project_bulk",
      }),
    );
    expect(mockRevalidate).toHaveBeenCalledWith("/admin/proyectos");
    expect(mockRedirect).toHaveBeenCalledWith("/admin/proyectos?deleted=1");
  });

  it("redirige si no hay ids para eliminar", async () => {
    const formData = new FormData();
    await deleteProjects(formData);
    expect(mockRedirect).toHaveBeenCalledWith("/admin/proyectos");
  });
});

// ── deleteExperiences (bulk delete) ─────────────────────────────────────────

describe("deleteExperiences (bulk)", () => {
  it("elimina varias experiencias y registra auditoría", async () => {
    const { db, del, run } = mockDbInstance();
    mockDb.mockResolvedValue(db as any);

    const formData = new FormData();
    formData.append("id", "50");
    formData.append("id", "51");

    await deleteExperiences(formData);

    expect(del).toHaveBeenCalledTimes(2);
    expect(mockAudit).toHaveBeenCalledTimes(2);
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "admin@pablo.cl",
        action: "eliminó (masivo)",
        entity: "experiencia",
        event: "content.delete_experience_bulk",
      }),
    );
    expect(mockRedirect).toHaveBeenCalledWith("/admin/experiencia?deleted=1");
  });
});

// ── deleteSkills (bulk delete) ──────────────────────────────────────────────

describe("deleteSkills (bulk)", () => {
  it("elimina varias habilidades y registra auditoría", async () => {
    const { db, del, run } = mockDbInstance();
    mockDb.mockResolvedValue(db as any);

    const formData = new FormData();
    formData.append("id", "10");
    formData.append("id", "20");

    await deleteSkills(formData);

    expect(del).toHaveBeenCalledTimes(2);
    expect(mockAudit).toHaveBeenCalledTimes(2);
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "admin@pablo.cl",
        action: "eliminó (masivo)",
        entity: "habilidad",
        event: "content.delete_skill_bulk",
      }),
    );
    expect(mockRedirect).toHaveBeenCalledWith("/admin/habilidades?deleted=1");
  });

  it("ignora ids no numéricos", async () => {
    const { db, del, run } = mockDbInstance();
    mockDb.mockResolvedValue(db as any);

    const formData = new FormData();
    formData.append("id", "abc");
    formData.append("id", "5");

    await deleteSkills(formData);

    expect(del).toHaveBeenCalledTimes(1);
  });
});
