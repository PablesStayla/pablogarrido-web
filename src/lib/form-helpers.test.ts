import { describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

import { bool, csv, idOrThrow, lines, num, str } from "./form-helpers";

describe("form-helpers", () => {
  it("extrae cadenas recortadas y valores por defecto", () => {
    const fd = new FormData();
    fd.set("name", "  Pablo Garrido  ");
    expect(str(fd, "name")).toBe("Pablo Garrido");
    expect(str(fd, "missing")).toBe("");
  });

  it("convierte números con fallback seguro ante valores no finitos", () => {
    const fd = new FormData();
    fd.set("order", "42");
    fd.set("bad", "abc");
    fd.set("inf", "Infinity");
    expect(num(fd, "order")).toBe(42);
    expect(num(fd, "bad", 7)).toBe(7);
    expect(num(fd, "inf", 3)).toBe(3);
  });

  it("interpreta checkboxes y booleanos explícitos", () => {
    const fd = new FormData();
    fd.set("a", "on");
    fd.set("b", "true");
    fd.set("c", "false");
    expect(bool(fd, "a")).toBe(true);
    expect(bool(fd, "b")).toBe(true);
    expect(bool(fd, "c")).toBe(false);
    expect(bool(fd, "missing")).toBe(false);
  });

  it("divide listas por línea y por coma filtrando vacíos", () => {
    const fd = new FormData();
    fd.set("bullets", " uno \n\n dos \n   \n tres ");
    fd.set("tags", " flotación, , cobre , , metalurgia ");
    expect(lines(fd, "bullets")).toEqual(["uno", "dos", "tres"]);
    expect(csv(fd, "tags")).toEqual(["flotación", "cobre", "metalurgia"]);
  });

  it("retorna el id numérico o redirige con error=missing-id", () => {
    const valid = new FormData();
    valid.set("id", "15");
    expect(idOrThrow(valid, "/admin/proyectos")).toBe(15);

    const invalid = new FormData();
    invalid.set("id", "0");
    expect(() => idOrThrow(invalid, "/admin/proyectos")).toThrow(
      "NEXT_REDIRECT:/admin/proyectos?error=missing-id",
    );
  });
});
