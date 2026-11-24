import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}

const redirectMock = vi.fn((url: string) => {
  throw new RedirectError(url);
});
const revalidatePathMock = vi.fn();
const cookieSetMock = vi.fn();
const requireAdminSessionMock = vi.fn();
const auditMock = vi.fn();
const updateTagsMock = vi.fn();
const reindexAssistantMock = vi.fn();
const purgeAnalyticsMock = vi.fn();
const createSessionTokenMock = vi.fn();
const getDbMock = vi.fn();

vi.mock("next/navigation", () => ({ redirect: (url: string) => redirectMock(url) }));
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePathMock(...a) }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: (...a: unknown[]) => cookieSetMock(...a) }),
}));
vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: () => requireAdminSessionMock(),
}));
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => auditMock(...a) }));
vi.mock("@/lib/revalidate-web", () => ({
  updateTagsWithWebhook: (...a: unknown[]) => updateTagsMock(...a),
}));
vi.mock("@/lib/assistant/reindex", () => ({
  reindexAssistant: (...a: unknown[]) => reindexAssistantMock(...a),
}));
vi.mock("@/lib/purge-analytics", () => ({
  purgeOldAnalyticsEvents: (...a: unknown[]) => purgeAnalyticsMock(...a),
}));
vi.mock("@/lib/auth", () => ({
  SESSION_COOKIE: "__Host-pk_session",
  sessionCookieOptions: { httpOnly: true },
  createSessionToken: (...a: unknown[]) => createSessionTokenMock(...a),
}));
vi.mock("@/db", () => ({ getDb: () => getDbMock() }));

import {
  purgeExpiredRateLimits,
  revalidateAllWebTags,
  revokeAllAdminSessions,
  triggerAnalyticsPurge,
  triggerAssistantReindex,
} from "./operations";

async function catchRedirect(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (error) {
    if (error instanceof RedirectError) return error.url;
    throw error;
  }
  throw new Error("expected redirect");
}

describe("operations server actions", () => {
  const prevLlm = process.env.LLM_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminSessionMock.mockResolvedValue({ email: "admin@example.com", name: "Admin" });
    auditMock.mockResolvedValue(undefined);
    updateTagsMock.mockResolvedValue(undefined);
    createSessionTokenMock.mockResolvedValue("fresh-jwt");
  });

  afterEach(() => {
    if (prevLlm === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = prevLlm;
  });

  it("revalidateAllWebTags invalida todas las etiquetas y respeta ruta segura", async () => {
    const fd = new FormData();
    fd.set("from", "/admin/ajustes");
    const url = await catchRedirect(() => revalidateAllWebTags(fd));
    expect(url).toBe("/admin/ajustes?revalidated=1");
    expect(updateTagsMock).toHaveBeenCalledTimes(1);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "system.revalidate_cache" }),
    );
  });

  it("triggerAssistantReindex avisa si falta LLM_API_KEY y reindexa si está presente", async () => {
    delete process.env.LLM_API_KEY;
    const disabledUrl = await catchRedirect(() => triggerAssistantReindex());
    expect(disabledUrl).toBe("/admin/sistema?error=llm-disabled");

    process.env.LLM_API_KEY = "test-key";
    getDbMock.mockResolvedValue({});
    reindexAssistantMock.mockResolvedValue({ chunks: 18, source: "db" });
    const okUrl = await catchRedirect(() => triggerAssistantReindex());
    expect(okUrl).toBe("/admin/sistema?reindexed=18");
  });

  it("triggerAnalyticsPurge purga eventos antiguos y audita el conteo", async () => {
    purgeAnalyticsMock.mockResolvedValue(42);
    const url = await catchRedirect(() => triggerAnalyticsPurge());
    expect(url).toBe("/admin/sistema?analyticsPurged=42");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "system.purge_analytics", after: { removed: 42 } }),
    );
  });

  it("purgeExpiredRateLimits borra filas vencidas y redirige con el total", async () => {
    getDbMock.mockResolvedValue({
      delete: () => ({
        where: () => ({ returning: async () => [{ key: "k1" }, { key: "k2" }] }),
      }),
    });
    const url = await catchRedirect(() => purgeExpiredRateLimits());
    expect(url).toBe("/admin/sistema?rateLimitsPurged=2");
  });

  it("revokeAllAdminSessions incrementa sessionEpoch y renueva la cookie actual", async () => {
    getDbMock.mockResolvedValue({
      update: () => ({
        set: () => ({
          where: () => ({ returning: async () => [{ epoch: 3, name: "Pablo" }] }),
        }),
      }),
    });
    const fd = new FormData();
    fd.set("from", "https://evil.example");
    const url = await catchRedirect(() => revokeAllAdminSessions(fd));
    expect(url).toBe("/admin/sistema?sessionsRevoked=1");
    expect(createSessionTokenMock).toHaveBeenCalledWith({
      email: "admin@example.com",
      name: "Pablo",
      epoch: 3,
    });
    expect(cookieSetMock).toHaveBeenCalledWith("__Host-pk_session", "fresh-jwt", {
      httpOnly: true,
    });
  });
});
