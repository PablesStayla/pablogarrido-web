import { afterEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const cookieSetMock = vi.fn();
const cookieGetMock = vi.fn();
const consumeRateLimitMock = vi.fn();
const resetRateLimitMock = vi.fn();
const auditMock = vi.fn();
const purgeAuditMock = vi.fn();
const getDbMock = vi.fn();
const verifyPasswordMock = vi.fn();
const createSessionTokenMock = vi.fn();
const verifySessionTokenMock = vi.fn();
const verifyTotpMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "198.51.100.7" }),
  cookies: async () => ({ get: cookieGetMock, set: cookieSetMock }),
}));
vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/audit", () => ({
  audit: (entry: unknown) => auditMock(entry),
  purgeOldAuditLog: () => purgeAuditMock(),
}));
vi.mock("@/lib/auth", () => ({
  SESSION_COOKIE: "__Host-pegm_session",
  sessionCookieOptions: { httpOnly: true, secure: true, path: "/", sameSite: "lax" },
  createSessionToken: (payload: unknown) => createSessionTokenMock(payload),
  verifySessionToken: (token: string) => verifySessionTokenMock(token),
}));
vi.mock("@/lib/password", () => ({
  verifyPassword: (plain: string, hash: string) => verifyPasswordMock(plain, hash),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientIp: () => "198.51.100.7",
  rateLimitKey: (scope: string, id: string) => `${scope}:${id}`,
  consumeRateLimit: (...args: unknown[]) => consumeRateLimitMock(...args),
  resetRateLimit: (key: string) => resetRateLimitMock(key),
}));
vi.mock("@/lib/totp", () => ({
  verifyTotp: (secret: string, code: string) => verifyTotpMock(secret, code),
}));

import { login, logout } from "./auth";

function makeForm(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

function mockUserDb(user: { name: string; passwordHash: string; sessionEpoch: number } | null) {
  getDbMock.mockResolvedValue({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (user ? [user] : []),
        }),
      }),
    }),
  });
}

describe("actions/auth", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("valida campos antes de consumir rate limit", async () => {
    const res = await login({}, makeForm({ email: "no-es-correo", password: "" }));
    expect(res.error).toBeTruthy();
    expect(consumeRateLimitMock).not.toHaveBeenCalled();
  });

  it("bloquea cuando se supera el rate limit", async () => {
    consumeRateLimitMock.mockResolvedValue(false);
    const res = await login({}, makeForm({ email: "pablo@pegm.cl", password: "secretpassword" }));
    expect(res.error).toContain("Demasiados intentos");
    expect(getDbMock).not.toHaveBeenCalled();
  });

  it("aplica un tope por cuenta además del de IP+correo", async () => {
    consumeRateLimitMock.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const res = await login({}, makeForm({ email: "Pablo@pegm.cl", password: "secretpassword" }));
    expect(res.error).toContain("Demasiados intentos");
    expect(consumeRateLimitMock).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(/^login:/),
      5,
      900000,
    );
    expect(consumeRateLimitMock).toHaveBeenNthCalledWith(
      2,
      "login-account:pablo@pegm.cl",
      20,
      900000,
    );
    expect(getDbMock).not.toHaveBeenCalled();
  });

  it("informa error de BD caída y registra fallos de credenciales", async () => {
    consumeRateLimitMock.mockResolvedValue(true);
    getDbMock.mockRejectedValueOnce(new Error("db offline"));
    const down = await login({}, makeForm({ email: "pablo@pegm.cl", password: "secretpassword" }));
    expect(down.error).toBe("La base de datos no está disponible.");

    mockUserDb({ name: "Pablo", passwordHash: "hash", sessionEpoch: 1 });
    verifyPasswordMock.mockResolvedValue(false);
    const invalid = await login(
      {},
      makeForm({ email: "pablo@pegm.cl", password: "wrongpassword" }),
    );
    expect(invalid.error).toBe("Credenciales inválidas.");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "auth.login_failure" }),
    );
  });

  it("exige TOTP cuando ADMIN_TOTP_SECRET está definido", async () => {
    vi.stubEnv("ADMIN_TOTP_SECRET", "JBSWY3DPEHPK3PXP");
    consumeRateLimitMock.mockResolvedValue(true);
    mockUserDb({ name: "Pablo", passwordHash: "hash", sessionEpoch: 2 });
    verifyPasswordMock.mockResolvedValue(true);
    verifyTotpMock.mockReturnValue(false);

    const res = await login(
      {},
      makeForm({ email: "pablo@pegm.cl", password: "secretpassword", totp: "000000" }),
    );
    expect(res.error).toBe("Código de verificación inválido.");
    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ event: "auth.mfa_failure" }));
  });

  it("emite cookie de sesión y previene open redirect al iniciar sesión", async () => {
    vi.stubEnv("ADMIN_TOTP_SECRET", "");
    consumeRateLimitMock.mockResolvedValue(true);
    mockUserDb({ name: "Pablo", passwordHash: "hash", sessionEpoch: 3 });
    verifyPasswordMock.mockResolvedValue(true);
    createSessionTokenMock.mockResolvedValue("signed-jwt-token");

    await expect(
      login(
        {},
        makeForm({
          email: "pablo@pegm.cl",
          password: "secretpassword",
          from: "https://evil.example/phish",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin");

    expect(resetRateLimitMock).toHaveBeenCalledTimes(2);
    expect(cookieSetMock).toHaveBeenCalledWith(
      "__Host-pegm_session",
      "signed-jwt-token",
      expect.objectContaining({ httpOnly: true, secure: true }),
    );
  });

  it("cierra sesión auditando al usuario y caducando la cookie con sus atributos", async () => {
    cookieGetMock.mockReturnValue({ value: "active-token" });
    verifySessionTokenMock.mockResolvedValue({ email: "pablo@pegm.cl", name: "Pablo", epoch: 1 });

    await expect(logout()).rejects.toThrow("NEXT_REDIRECT:/admin/login");

    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ event: "auth.logout" }));
    expect(cookieSetMock).toHaveBeenCalledWith(
      "__Host-pegm_session",
      "",
      expect.objectContaining({ maxAge: 0, secure: true, path: "/" }),
    );
  });
});
