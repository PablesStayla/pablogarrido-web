import { describe, expect, it } from "vitest";
import { formatClp } from "./money";

describe("formatClp", () => {
  it("formatea montos en pesos chilenos sin decimales", () => {
    expect(formatClp(0)).toMatch(/\$0/);
    expect(formatClp(49900)).toMatch(/\$49\.900/);
    expect(formatClp(1250000)).toMatch(/\$1\.250\.000/);
  });

  it("conserva el signo negativo", () => {
    expect(formatClp(-15000)).toMatch(/\$?-?\$?15\.000/);
    expect(formatClp(-15000)).toContain("-");
  });
});
