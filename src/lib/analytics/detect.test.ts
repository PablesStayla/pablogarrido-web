import { describe, expect, it } from "vitest";
import { detectBrowser, detectDevice, isBotUserAgent, resolveCountry } from "./detect";

describe("detectDevice", () => {
  it("clasifica tablet, móvil y escritorio", () => {
    expect(detectDevice("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("Tablet");
    expect(detectDevice("Mozilla/5.0 (Linux; Android 14; SM-S921B)")).toBe("Móvil");
    expect(detectDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)")).toBe("Móvil");
    expect(detectDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4)")).toBe("Escritorio");
  });
});

describe("detectBrowser", () => {
  it("detecta Edge, Firefox, Chrome, Safari y otros", () => {
    expect(detectBrowser("Mozilla/5.0 Edg/125.0.0.0")).toBe("Edge");
    expect(detectBrowser("Mozilla/5.0 Firefox/126.0")).toBe("Firefox");
    expect(detectBrowser("Mozilla/5.0 Chrome/125.0.0.0 Safari/537.36")).toBe("Chrome");
    expect(detectBrowser("Mozilla/5.0 Version/17.4 Safari/605.1.15")).toBe("Safari");
    expect(detectBrowser("curl/8.4.0")).toBe("Otro");
  });

  it("Edge gana a Chrome aunque el UA contenga Chrome/", () => {
    expect(detectBrowser("Mozilla/5.0 Chrome/125.0.0.0 Edg/125.0.0.0")).toBe("Edge");
  });
});

describe("resolveCountry", () => {
  it("acepta códigos ISO de dos letras solo en Vercel", () => {
    expect(resolveCountry(true, "CL")).toBe("CL");
    expect(resolveCountry(false, "CL")).toBe("Desconocido");
    expect(resolveCountry(true, "chl")).toBe("Desconocido");
    expect(resolveCountry(true, null)).toBe("Desconocido");
  });
});

describe("isBotUserAgent", () => {
  it("detecta bots y agentes headless", () => {
    expect(isBotUserAgent("Googlebot/2.1")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 HeadlessChrome/125.0")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4)")).toBe(false);
  });
});
