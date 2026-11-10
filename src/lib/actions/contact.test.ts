import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock, consumeRateLimitMock, insertValuesMock, getDbMock } = vi.hoisted(() => ({
  headersMock: vi.fn(async () => new Headers({ "x-real-ip": "1.2.3.4" })),
  consumeRateLimitMock: vi.fn(async () => true),
  insertValuesMock: vi.fn(async () => undefined),
  getDbMock: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: headersMock }));
vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    consumeRateLimit: consumeRateLimitMock,
  };
});
vi.mock("@/db", () => ({
  getDb: getDbMock.mockImplementation(async () => ({
    insert: () => ({ values: insertValuesMock }),
  })),
}));

import { sendMessage } from "./contact";

function validContactForm() {
  const form = new FormData();
  form.set("name", "Ana");
  form.set("email", "ana@ejemplo.cl");
  form.set("body", "Hola, quiero consultar por un proyecto metalúrgico.");
  return form;
}

const originalLimit = process.env.CONTACT_RATE_LIMIT_PER_HOUR;

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.CONTACT_RATE_LIMIT_PER_HOUR;
});

afterEach(() => {
  if (originalLimit === undefined) delete process.env.CONTACT_RATE_LIMIT_PER_HOUR;
  else process.env.CONTACT_RATE_LIMIT_PER_HOUR = originalLimit;
});

describe("sendMessage: CONTACT_RATE_LIMIT_PER_HOUR", () => {
  it("usa CONTACT_RATE_LIMIT_PER_HOUR cuando es entero >= 1", async () => {
    process.env.CONTACT_RATE_LIMIT_PER_HOUR = "12";
    const result = await sendMessage({}, validContactForm());
    expect(result).toEqual({ ok: true });
    expect(consumeRateLimitMock).toHaveBeenCalledWith(expect.any(String), 12, 60 * 60 * 1000);
  });

  it("vuelve a 5 cuando CONTACT_RATE_LIMIT_PER_HOUR falta o es inválido", async () => {
    process.env.CONTACT_RATE_LIMIT_PER_HOUR = "0";
    await sendMessage({}, validContactForm());
    expect(consumeRateLimitMock).toHaveBeenCalledWith(expect.any(String), 5, 60 * 60 * 1000);
  });
});

