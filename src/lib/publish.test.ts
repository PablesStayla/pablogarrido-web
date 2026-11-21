import { describe, expect, it } from "vitest";
import { publishState } from "./publish";

const now = new Date("2026-11-12T12:00:00Z");

describe("publishState", () => {
  it("trata un borrador como no visible aunque la fecha ya pasó", () => {
    expect(publishState("draft", null, now)).toBe("draft");
    expect(publishState("draft", new Date("2026-11-01T00:00:00Z"), now)).toBe("draft");
  });

  it("marca como programado si status es published y la fecha es futura", () => {
    expect(publishState("published", new Date("2026-11-20T00:00:00Z"), now)).toBe("scheduled");
  });

  it("marca como publicado sin fecha o con fecha pasada", () => {
    expect(publishState("published", null, now)).toBe("published");
    expect(publishState("published", new Date("2026-11-01T00:00:00Z"), now)).toBe("published");
    expect(publishState("published", now, now)).toBe("published");
  });
});
