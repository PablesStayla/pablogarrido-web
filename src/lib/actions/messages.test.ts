import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  redirectMock,
  revalidatePathMock,
  auditMock,
  getDbMock,
  selectLimitMock,
  updateWhereMock,
  deleteWhereMock,
} = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  revalidatePathMock: vi.fn(),
  auditMock: vi.fn(),
  getDbMock: vi.fn(),
  selectLimitMock: vi.fn(),
  updateWhereMock: vi.fn(),
  deleteWhereMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: vi.fn(async () => ({
    email: "admin@pablo.cl",
    name: "Pablo",
    role: "ADMIN",
  })),
}));
vi.mock("@/lib/audit", () => ({ audit: auditMock }));
vi.mock("@/db", () => ({
  getDb: getDbMock.mockImplementation(async () => ({
    select: () => ({ from: () => ({ where: () => ({ limit: selectLimitMock }) }) }),
    update: () => ({
      set: () => ({
        where: (...a: unknown[]) => {
          updateWhereMock(...a);
          return { returning: async () => [{ id: 1 }, { id: 2 }] };
        },
      }),
    }),
    delete: () => ({
      where: (...a: unknown[]) => {
        deleteWhereMock(...a);
        return { returning: async () => [{ id: 3 }] };
      },
    }),
  })),
}));

import {
  deleteMessage,
  deleteReadMessages,
  markAllMessagesRead,
  toggleMessageRead,
} from "./messages";

function formWithId(id?: string): FormData {
  const form = new FormData();
  if (id !== undefined) form.set("id", id);
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  selectLimitMock.mockResolvedValue([{ id: 7, read: false }]);
});

describe("acciones de mensajes del panel", () => {
  it("toggleMessageRead rechaza id inválido sin tocar la BD y redirige a ?error=invalid", async () => {
    for (const bad of [undefined, "", "abc", "0", "-3", "1.5"]) {
      await expect(toggleMessageRead(formWithId(bad))).rejects.toThrow(
        "REDIRECT:/admin/mensajes?error=invalid",
      );
    }
    expect(getDbMock).not.toHaveBeenCalled();
    expect(auditMock).not.toHaveBeenCalled();
  });

  it("deleteMessage rechaza id inválido sin tocar la BD y redirige a ?error=invalid", async () => {
    for (const bad of [undefined, "", "abc", "0", "-3", "1.5"]) {
      await expect(deleteMessage(formWithId(bad))).rejects.toThrow(
        "REDIRECT:/admin/mensajes?error=invalid",
      );
    }
    expect(getDbMock).not.toHaveBeenCalled();
    expect(auditMock).not.toHaveBeenCalled();
  });

  it("toggleMessageRead alterna el estado cuando el id es válido", async () => {
    await expect(toggleMessageRead(formWithId("7"))).rejects.toThrow("REDIRECT:/admin/mensajes");
    expect(getDbMock).toHaveBeenCalledTimes(1);
    expect(updateWhereMock).toHaveBeenCalledTimes(1);
    expect(auditMock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/mensajes");
  });

  it("deleteMessage elimina y registra auditoría cuando el id es válido", async () => {
    await expect(deleteMessage(formWithId("7"))).rejects.toThrow("REDIRECT:/admin/mensajes");
    expect(getDbMock).toHaveBeenCalledTimes(1);
    expect(deleteWhereMock).toHaveBeenCalledTimes(1);
    expect(auditMock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/mensajes");
  });

  it("markAllMessagesRead marca todos como leídos y audita", async () => {
    await expect(markAllMessagesRead()).rejects.toThrow("REDIRECT:/admin/mensajes?markedRead=1");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "message.mark_all_read", after: { count: 2 } }),
    );
  });

  it("deleteReadMessages elimina los leídos y audita", async () => {
    await expect(deleteReadMessages()).rejects.toThrow("REDIRECT:/admin/mensajes?deleted=1");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "message.delete_read", after: { count: 1 } }),
    );
  });
});
