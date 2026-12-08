import { describe, expect, it } from "vitest";
import { CALC_TIPOS } from "../types";
import { calcularEstado, estadoPadrao, ajustarEstado, pessoasDoEstado } from "../registro";
import { codificarEstado, decodificarEstado, normalizarEstado, MAX_ESTADO_CHARS } from "../encode";

describe("estado ⇄ base64url", () => {
  it("ida e volta em todas as calculadoras", () => {
    for (const tipo of CALC_TIPOS) {
      const estado = estadoPadrao(tipo, 37);
      const codigo = codificarEstado(estado);
      expect(codigo).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(decodificarEstado(codigo)).toEqual(estado);
      expect(pessoasDoEstado(estado)).toBe(37);
    }
  });

  it("recusa lixo sem lançar", () => {
    expect(decodificarEstado(null)).toBeNull();
    expect(decodificarEstado("")).toBeNull();
    expect(decodificarEstado("não-é-base64!")).toBeNull();
    expect(decodificarEstado("e30")).toBeNull(); // "{}"
    expect(decodificarEstado("a".repeat(MAX_ESTADO_CHARS + 1))).toBeNull();
    expect(normalizarEstado({ v: 1, t: "outra" })).toBeNull();
    expect(normalizarEstado({ v: 2, t: "churrasco", i: {} })).toBeNull();
  });

  it("saneia o input decodificado", () => {
    const estado = normalizarEstado({ v: 1, t: "churrasco", i: { homens: 9999999, extra: "<script>" } });
    expect(estado?.tipo).toBe("churrasco");
    expect(estado && "homens" in estado.input && estado.input.homens).toBe(5000);
    expect(JSON.stringify(estado)).not.toContain("script");
  });

  it("ajustarEstado recalcula para outro público", () => {
    const estado = estadoPadrao("festa-infantil", 40);
    const menor = ajustarEstado(estado, 18);
    expect(pessoasDoEstado(menor)).toBe(18);
    expect(calcularEstado(menor).pessoas).toBe(18);
  });
});
