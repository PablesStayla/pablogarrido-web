import { beforeEach, describe, expect, it, vi } from "vitest";

// biome-ignore lint/suspicious/noExplicitAny: mocks de auth en tests de exportación

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  verifySessionToken: vi.fn(),
  SESSION_COOKIE: "pk_session",
}));

vi.mock("@/lib/data", () => ({
  adminSessionEpoch: vi.fn(),
}));

import { cookies } from "next/headers";
import { verifySessionToken } from "@/lib/auth";
import { adminSessionEpoch } from "@/lib/data";
import { verifyAdminExport } from "./export-auth";

const mockCookies = vi.mocked(cookies) as ReturnType<typeof vi.fn>;
const mockVerify = vi.mocked(verifySessionToken);
const mockEpoch = vi.mocked(adminSessionEpoch);

const session = { email: "admin@pablo.cl", name: "Admin", epoch: 1 };

const conCookie = (value: string | undefined) => {
  mockCookies.mockResolvedValue({ get: () => ({ value }) });
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("verifyAdminExport: autenticación para rutas de exportación CSV", () => {
  it("retorna null si no hay cookie de sesión", async () => {
    conCookie(undefined);
    const result = await verifyAdminExport();
    expect(result).toBeNull();
  });

  it("retorna null si el token es inválido", async () => {
    conCookie("tok-invalido");
    mockVerify.mockResolvedValue(null);
    const result = await verifyAdminExport();
    expect(result).toBeNull();
  });

  it("retorna null si el epoch del token es obsoleto", async () => {
    conCookie("tok");
    mockVerify.mockResolvedValue(session);
    mockEpoch.mockResolvedValue(5);
    const result = await verifyAdminExport();
    expect(result).toBeNull();
  });

  it("retorna null si el usuario no existe en la BD (epoch nulo)", async () => {
    conCookie("tok");
    mockVerify.mockResolvedValue(session);
    mockEpoch.mockResolvedValue(null);
    const result = await verifyAdminExport();
    expect(result).toBeNull();
  });

  it("retorna la sesión cuando el epoch coincide", async () => {
    conCookie("tok-valido");
    mockVerify.mockResolvedValue(session);
    mockEpoch.mockResolvedValue(1);
    const result = await verifyAdminExport();
    expect(result).toEqual({ session });
  });
});
