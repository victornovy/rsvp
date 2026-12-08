import { describe, expect, it } from "vitest";
import { calcularCasamento, casamentoPadrao, type CasamentoInput } from "../casamento";

const base = (parcial: Partial<CasamentoInput> = {}): CasamentoInput => ({
  ...casamentoPadrao(0),
  adultos: 0,
  criancas: 0,
  ...parcial,
});
const item = (r: ReturnType<typeof calcularCasamento>, id: string) => r.itens.find((i) => i.id === id);

describe("casamento", () => {
  it("coquetel, só adultos: 15 salgados por adulto", () => {
    const r = calcularCasamento(base({ adultos: 100 }));
    expect(item(r, "salgados")?.quantidade).toBe(1500);
    expect(item(r, "docinhos")?.quantidade).toBe(500);
    expect(item(r, "bem-casados")?.quantidade).toBe(150);
    expect(item(r, "bolo")?.compra).toBe("bolo de 10 kg");
    // 100 / 6 = 16,7 → 17 garrafas
    expect(item(r, "espumante")?.compra).toBe("17 garrafas de 750 ml");
    expect(r.destaque).toBe("1.500 salgados e 500 docinhos para 100 convidados");
  });

  it("só crianças: 8 salgados no coquetel, sem espumante nem cerveja", () => {
    const r = calcularCasamento(base({ criancas: 10 }));
    expect(item(r, "salgados")?.quantidade).toBe(80);
    expect(item(r, "espumante")).toBeUndefined();
    expect(item(r, "cerveja")).toBeUndefined();
    expect(item(r, "suco")).toBeDefined();
  });

  it("jantar: 6 salgados de entrada + pratos, criança come metade", () => {
    const r = calcularCasamento(base({ adultos: 10, criancas: 2, formato: "jantar" }));
    expect(item(r, "salgados")?.quantidade).toBe(72);
    expect(item(r, "proteina")?.quantidade).toBeCloseTo(11 * 250);
    expect(item(r, "proteina")?.compra).toBe("3 kg");
    expect(item(r, "acompanhamentos")?.quantidade).toBeCloseTo(11 * 200);
    expect(item(r, "salada")?.quantidade).toBeCloseTo(11 * 100);
  });

  it("itens desmarcados somem", () => {
    const r = calcularCasamento(
      base({
        adultos: 50,
        itens: { salgados: false, docinhos: true, bolo: false, bemCasados: false, bebidas: false, espumante: false },
      }),
    );
    expect(r.itens.map((i) => i.id)).toEqual(["docinhos"]);
    expect(r.destaque).toBe("250 docinhos para 50 convidados");
  });

  it("bebidas: mais horas, mais cerveja", () => {
    const curto = calcularCasamento(base({ adultos: 50, horas: 4 }));
    const longo = calcularCasamento(base({ adultos: 50, horas: 8 }));
    expect(item(longo, "cerveja")!.quantidade).toBeCloseTo(item(curto, "cerveja")!.quantidade * 2);
  });
});
