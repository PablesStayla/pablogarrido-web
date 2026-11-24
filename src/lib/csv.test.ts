import { describe, expect, it } from "vitest";
import { escapeCsvCell, toCsv } from "./csv";

describe("csv serializer", () => {
  it("escapa comillas, comas y saltos de línea según RFC 4180", () => {
    expect(escapeCsvCell('Hola, "mundo"')).toBe('"Hola, ""mundo"""');
    expect(escapeCsvCell("línea 1\nlínea 2")).toBe('"línea 1\nlínea 2"');
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
  });

  it("neutraliza prefijos de inyección de fórmulas (=, +, -, @, tab, CR)", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell("\tfoo")).toBe("'\tfoo");
  });

  it("genera CSV con BOM UTF-8 y CRLF", () => {
    const out = toCsv(["ID", "Nombre"], [[1, "Pablo, Ing."]]);
    expect(out.startsWith("\uFEFFID,Nombre\r\n")).toBe(true);
    expect(out).toBe('\uFEFFID,Nombre\r\n1,"Pablo, Ing."\r\n');
  });
});
