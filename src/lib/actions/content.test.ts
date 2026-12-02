import { afterEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const revalidatePathMock = vi.fn();
const cookieSetMock = vi.fn();
const requireAdminSessionMock = vi.fn();
const adminGetSettingsMock = vi.fn();
const auditMock = vi.fn();
const updateTagsMock = vi.fn();
const getDbMock = vi.fn();
const verifyPasswordMock = vi.fn();
const hashPasswordMock = vi.fn();
const createSessionTokenMock = vi.fn();

vi.mock("next/navigation", () => ({ redirect: (u: string) => redirectMock(u) }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePathMock(p) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: cookieSetMock }) }));
vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: () => requireAdminSessionMock(),
}));
vi.mock("@/lib/data", () => ({ adminGetSettings: () => adminGetSettingsMock() }));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/lib/revalidate-web", () => ({
  updateTagsWithWebhook: (...tags: unknown[]) => updateTagsMock(...tags),
}));
vi.mock("@/lib/password", () => ({
  verifyPassword: (a: string, b: string) => verifyPasswordMock(a, b),
  hashPassword: (p: string) => hashPasswordMock(p),
}));
vi.mock("@/lib/auth", () => ({
  SESSION_COOKIE: "__Host-pegm_session",
  sessionCookieOptions: { httpOnly: true, secure: true, path: "/" },
  createSessionToken: (p: unknown) => createSessionTokenMock(p),
}));

import {
  deleteCertification,
  deleteEducation,
  deleteExperience,
  saveCertification,
  saveEducation,
  saveExperience,
} from "./experience";
import {
  deleteProject,
  duplicateProject,
  saveProject,
  toggleProjectFeatured,
  toggleProjectStatus,
} from "./projects";
import { changePassword, saveSettings } from "./settings";
import { deleteLanguage, deleteSkill, saveLanguage, saveSkill } from "./skills";
import { createMockActionDb, formOf } from "./test-helpers";

function makeDb(existing: unknown = { id: 1 }) {
  const mock = createMockActionDb(existing);
  getDbMock.mockResolvedValue(mock.db);
  return { inserts: mock.inserts, updates: mock.updates };
}

describe("actions/content", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("actualiza ajustes y rota sessionEpoch + cookie al cambiar contraseña", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "pablo@pegm.cl", name: "Pablo" });
    adminGetSettingsMock.mockResolvedValue({ name: "Antes" });
    const db = makeDb({ id: 1, passwordHash: "old-hash", sessionEpoch: 4 });

    await expect(
      saveSettings(
        formOf({
          name: "Pablo Garrido",
          title: "Ingeniero Civil Metalúrgico",
          tagline: "Procesos y simulación",
          location: "Concepción, Chile",
          email: "pablo@pegm.cl",
          linkedin: "https://linkedin.com/in/pablo",
          github: "https://github.com/PablesStayla",
          availability: "Disponible",
          aboutHeading: "Sobre mí",
          aboutP1: "Párrafo uno",
          aboutP2: "Párrafo dos",
          aboutP3: "Párrafo tres",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/ajustes?saved=1");
    expect(updateTagsMock).toHaveBeenCalledWith("settings");

    verifyPasswordMock.mockResolvedValueOnce(false);
    await expect(
      changePassword(formOf({ current: "mala", next: "NuevaClaveSegura123" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/ajustes?error=password-wrong");

    verifyPasswordMock.mockResolvedValueOnce(true);
    hashPasswordMock.mockResolvedValueOnce("new-hash");
    createSessionTokenMock.mockResolvedValueOnce("rotated-jwt");
    await expect(
      changePassword(formOf({ current: "actual", next: "NuevaClaveSegura123" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/ajustes?saved=password");
    expect(db.updates.at(-1)).toEqual({ passwordHash: "new-hash", sessionEpoch: 5 });
    expect(cookieSetMock).toHaveBeenCalledWith(
      "__Host-pegm_session",
      "rotated-jwt",
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it("crea y elimina proyectos generando slug automático cuando falta", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "pablo@pegm.cl", name: "Pablo" });
    const db = makeDb({ id: 10, title: "Proyecto" });

    await expect(
      saveProject(
        formOf({
          title: "Simulador Flotación Cu",
          category: "Simulación",
          year: "2026",
          summary: "Modelo cinético interactivo de celdas de flotación.",
          tags: "Flotación, Cobre",
          published: "on",
          featured: "on",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/proyectos?saved=1");
    expect(db.inserts[0]).toMatchObject({ slug: "simulador-flotacion-cu", status: "published" });

    await expect(deleteProject(formOf({ id: "10" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/proyectos?trashed=1",
    );
    expect(updateTagsMock).toHaveBeenCalledWith("projects");
  });

  it("gestiona experiencia, educación, certificaciones, idiomas y habilidades", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "pablo@pegm.cl", name: "Pablo" });
    const db = makeDb({ id: 3 });

    await expect(
      saveExperience(
        formOf({
          period: "2024 – Presente",
          role: "Ingeniero de Procesos",
          company: "Minera Demo",
          highlights: "Logro 1\nLogro 2",
          sortOrder: "1",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/experiencia?saved=1");
    await expect(deleteExperience(formOf({ id: "3" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/experiencia?trashed=1",
    );

    await expect(
      saveEducation(
        formOf({
          period: "2018 – 2024",
          degree: "Ingeniería Civil Metalúrgica",
          school: "Universidad de Concepción",
          note: "Distinción máxima",
          sortOrder: "1",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/educacion?saved=1");
    await expect(deleteEducation(formOf({ id: "3" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/educacion?trashed=1",
    );

    await expect(saveCertification(formOf({ name: "Six Sigma", sortOrder: "1" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/educacion?saved=1",
    );
    await expect(
      saveLanguage(formOf({ name: "Inglés", level: "C1", sortOrder: "1" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/educacion?saved=1");

    await expect(
      saveSkill(formOf({ kind: "area", name: "Hidrometalurgia", sortOrder: "1" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/habilidades?saved=1");
    await expect(deleteSkill(formOf({ id: "3" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/habilidades?trashed=1",
    );
    expect(db.inserts.length).toBeGreaterThanOrEqual(5);
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/habilidades");
  });

  it("alterna estado, destacado y duplica un proyecto en borrador", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "pablo@pegm.cl", name: "Pablo" });
    const db = makeDb({
      id: 22,
      title: "Balance de Masa",
      slug: "balance-de-masa",
      category: "Simulación",
      year: "2026",
      summary: "Resumen técnico.",
      outcome: "Impacto.",
      problem: "Problema.",
      features: ["A"],
      demoUrl: "",
      repoUrl: "",
      developmentStatus: "mvp",
      tags: ["Cu"],
      featured: false,
      status: "published",
      sortOrder: 2,
    });

    await expect(toggleProjectStatus(formOf({ id: "22" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/proyectos?saved=1",
    );
    expect(db.updates[0]).toMatchObject({ status: "draft" });

    await expect(toggleProjectFeatured(formOf({ id: "22" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/proyectos?saved=1",
    );
    expect(db.updates[1]).toMatchObject({ featured: true });

    await expect(duplicateProject(formOf({ id: "22" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/proyectos?duplicated=1",
    );
    expect(db.inserts[0]).toMatchObject({
      title: "Balance de Masa (copia)",
      status: "draft",
      featured: false,
    });
    expect(updateTagsMock).toHaveBeenCalledWith("projects");
  });

  const ADMIN = { email: "pablo@pegm.cl", name: "Pablo" };

  it.each([
    ["saveSettings", saveSettings, "/admin/ajustes"],
    ["changePassword", changePassword, "/admin/ajustes"],
    ["saveProject", saveProject, "/admin/proyectos"],
    ["saveExperience", saveExperience, "/admin/experiencia"],
    ["saveEducation", saveEducation, "/admin/educacion"],
    ["saveCertification", saveCertification, "/admin/educacion"],
    ["saveLanguage", saveLanguage, "/admin/educacion"],
    ["saveSkill", saveSkill, "/admin/habilidades"],
  ])("%s redirige con error=invalid ante un formulario vacío", async (_n, accion, ruta) => {
    requireAdminSessionMock.mockResolvedValue(ADMIN);
    makeDb();
    await expect(accion(formOf({}))).rejects.toThrow(`NEXT_REDIRECT:${ruta}?error=invalid`);
  });

  it.each([
    ["deleteProject", deleteProject, "/admin/proyectos"],
    ["toggleProjectStatus", toggleProjectStatus, "/admin/proyectos"],
    ["toggleProjectFeatured", toggleProjectFeatured, "/admin/proyectos"],
    ["duplicateProject", duplicateProject, "/admin/proyectos"],
    ["deleteExperience", deleteExperience, "/admin/experiencia"],
    ["deleteEducation", deleteEducation, "/admin/educacion"],
    ["deleteCertification", deleteCertification, "/admin/educacion"],
    ["deleteLanguage", deleteLanguage, "/admin/educacion"],
    ["deleteSkill", deleteSkill, "/admin/habilidades"],
  ])("%s redirige con error=missing-id cuando falta el id", async (_n, accion, ruta) => {
    requireAdminSessionMock.mockResolvedValue(ADMIN);
    makeDb();
    await expect(accion(formOf({}))).rejects.toThrow(`NEXT_REDIRECT:${ruta}?error=missing-id`);
  });

  it.each([
    ["toggleProjectStatus", toggleProjectStatus],
    ["toggleProjectFeatured", toggleProjectFeatured],
    ["duplicateProject", duplicateProject],
  ])("%s redirige con error=missing-id si el proyecto no existe", async (_n, accion) => {
    requireAdminSessionMock.mockResolvedValue(ADMIN);
    makeDb(null);
    await expect(accion(formOf({ id: "99" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/proyectos?error=missing-id",
    );
  });

  it("changePassword rechaza la contraseña actual incorrecta o un usuario inexistente", async () => {
    requireAdminSessionMock.mockResolvedValue(ADMIN);
    const form = formOf({ current: "vieja-clave-123", next: "nueva-clave-segura-456" });

    makeDb({ id: 1, passwordHash: "h", sessionEpoch: 0 });
    verifyPasswordMock.mockResolvedValue(false);
    await expect(changePassword(form)).rejects.toThrow(
      "NEXT_REDIRECT:/admin/ajustes?error=password-wrong",
    );

    makeDb(null);
    await expect(changePassword(form)).rejects.toThrow(
      "NEXT_REDIRECT:/admin/ajustes?error=password-wrong",
    );
    expect(cookieSetMock).not.toHaveBeenCalled();
  });

  it("actualiza registros existentes (con id) en cada entidad y elimina certificaciones e idiomas", async () => {
    requireAdminSessionMock.mockResolvedValue(ADMIN);
    const db = makeDb({ id: 7 });
    const casos: Array<[Promise<unknown>, string]> = [
      [
        saveProject(
          formOf({
            id: "7",
            title: "Proyecto editado",
            category: "Simulación",
            year: "2026",
            summary: "Resumen técnico del proyecto editado.",
          }),
        ),
        "/admin/proyectos",
      ],
      [
        saveExperience(
          formOf({ id: "7", period: "2024", role: "Rol", company: "Empresa", sortOrder: "1" }),
        ),
        "/admin/experiencia",
      ],
      [
        saveEducation(
          formOf({ id: "7", period: "2018", degree: "Título", school: "Colegio", sortOrder: "1" }),
        ),
        "/admin/educacion",
      ],
      [saveCertification(formOf({ id: "7", name: "Cert", sortOrder: "1" })), "/admin/educacion"],
      [
        saveLanguage(formOf({ id: "7", name: "Inglés", level: "B2", sortOrder: "1" })),
        "/admin/educacion",
      ],
      [
        saveSkill(formOf({ id: "7", kind: "software", name: "Python", sortOrder: "1" })),
        "/admin/habilidades",
      ],
    ];
    for (const [promesa, ruta] of casos) {
      await expect(promesa).rejects.toThrow(`NEXT_REDIRECT:${ruta}?saved=1`);
    }
    expect(db.updates).toHaveLength(6);
    expect(db.inserts).toHaveLength(0);

    for (const accion of [deleteCertification, deleteLanguage]) {
      await expect(accion(formOf({ id: "7" }))).rejects.toThrow(
        "NEXT_REDIRECT:/admin/educacion?trashed=1",
      );
    }
    expect(updateTagsMock).toHaveBeenCalledWith("education", "certifications", "languages");
  });
});
