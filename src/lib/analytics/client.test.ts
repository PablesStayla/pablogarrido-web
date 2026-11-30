import { describe, expect, it } from "vitest";
import {
  buildAnalyticsEvent,
  resolveClickRecord,
  reusableSession,
  SESSION_TTL_MS,
  shouldTrack,
} from "./client";

const ORIGIN = "https://pablogarrido.vercel.app";

describe("shouldTrack", () => {
  const base = {
    blocked: false,
    path: "/",
    allowLocal: false,
    hostname: "pablogarrido.vercel.app",
  };

  it("mide rutas públicas en producción", () => {
    expect(shouldTrack(base)).toBe(true);
  });

  it("respeta el bloqueo del navegador (DNT/GPC)", () => {
    expect(shouldTrack({ ...base, blocked: true })).toBe(false);
  });

  it("ignora rutas no públicas", () => {
    expect(shouldTrack({ ...base, path: "/admin" })).toBe(false);
  });

  it("ignora localhost salvo permiso explícito", () => {
    expect(shouldTrack({ ...base, hostname: "localhost" })).toBe(false);
    expect(shouldTrack({ ...base, hostname: "localhost", allowLocal: true })).toBe(true);
  });
});

describe("reusableSession", () => {
  const now = 10_000_000;
  const stored = (last?: number) =>
    JSON.stringify({ sessionId: "s1", source: "google", campaign: "", last });

  it("reutiliza una sesión activa hace menos de 30 minutos", () => {
    expect(reusableSession(stored(now - 1000), now)).toEqual({
      sessionId: "s1",
      source: "google",
      campaign: "",
    });
  });

  it("descarta sesiones expiradas, sin marca de tiempo, vacías o corruptas", () => {
    expect(reusableSession(stored(now - SESSION_TTL_MS), now)).toBeNull();
    expect(reusableSession(stored(undefined), now)).toBeNull();
    expect(reusableSession(null, now)).toBeNull();
    expect(reusableSession("null", now)).toBeNull();
    expect(reusableSession("{no-json", now)).toBeNull();
  });
});

describe("resolveClickRecord", () => {
  const click = (href: string) => resolveClickRecord(new URL(href, ORIGIN), ORIGIN);

  it("reconoce CV propio, correo, GitHub y LinkedIn", () => {
    expect(click("/cv-pablo-garrido.pdf")).toEqual({ name: "cv_download", label: "cv" });
    expect(click("mailto:hola@example.com")).toEqual({ name: "email_click", label: "email" });
    expect(click("https://github.com/x")).toEqual({ name: "outbound_click", label: "github" });
    expect(click("https://cl.linkedin.com/in/x")).toEqual({
      name: "outbound_click",
      label: "linkedin",
    });
  });

  it("ignora el CV servido desde otro origen y enlaces no medidos", () => {
    expect(click("https://otro.cl/cv-pablo-garrido.pdf")).toBeNull();
    expect(click("/proyectos")).toBeNull();
  });
});

describe("buildAnalyticsEvent", () => {
  const page = { id: "p1", path: "/cursos" };

  it("completa valores por defecto y genera id", () => {
    const event = buildAnalyticsEvent("pageview", page);
    expect(event).toMatchObject({ pageId: "p1", path: "/cursos", label: "", value: 0 });
    expect(event.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("respeta etiqueta, valor e id explícitos", () => {
    expect(
      buildAnalyticsEvent("performance", page, { label: "LCP", value: 1200, id: "fijo" }),
    ).toEqual({
      id: "fijo",
      pageId: "p1",
      path: "/cursos",
      name: "performance",
      label: "LCP",
      value: 1200,
    });
  });
});
