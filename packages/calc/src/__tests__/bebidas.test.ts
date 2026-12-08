import { describe, expect, it } from "vitest";
import { BEBIDAS_PADRAO, calcularBebidas, type BebidasInput } from "../bebidas";

const base = (parcial: Partial<BebidasInput> = {}): BebidasInput => ({
  adultosBebem: 0,
  adultosNaoBebem: 0,
  criancas: 0,
  horas: 4,
  calor: false,
  bebidas: { ...BEBIDAS_PADRAO },
  ...parcial,
});
const item = (r: ReturnType<typeof calcularBebidas>, id: string) => r.itens.find((i) => i.id === id);

describe("bebidas", () => {
  it("só adultos que bebem: 1,2 L por 4h, latas em caixas de 12", () => {
    const r = calcularBebidas(base({ adultosBebem: 10 }));
    expect(item(r, "cerveja")?.quantidade).toBeCloseTo(12000);
    // 12 L / 350 ml = 34,3 → 35 latas → 3 caixas
    expect(item(r, "cerveja")?.compra).toBe("3 caixas com 12 latas (36 latas)");
    expect(item(r, "refrigerante")).toBeUndefined();
    expect(item(r, "suco")).toBeUndefined();
    expect(r.destaque).toBe("35 latas de cerveja e 5 kg de gelo");
  });

  it("só crianças: refrigerante, suco, água e gelo; nada de álcool", () => {
    const r = calcularBebidas(base({ criancas: 10, bebidas: { ...BEBIDAS_PADRAO, destilado: true } }));
    expect(item(r, "cerveja")).toBeUndefined();
    expect(item(r, "destilado")).toBeUndefined();
    expect(item(r, "refrigerante")?.compra).toBe("3 garrafas de 2 L");
    expect(item(r, "suco")?.compra).toBe("3 caixas de 1 L");
    expect(r.destaque).toBe("3 garrafas de refrigerante e 5 kg de gelo");
  });

  it("multiplicadores combinados: 8h e calor", () => {
    const r = calcularBebidas(base({ adultosBebem: 10, horas: 8, calor: true }));
    expect(item(r, "cerveja")?.quantidade).toBeCloseTo(12000 * 2 * 1.3);
    expect(item(r, "agua")?.quantidade).toBeCloseTo(10 * 500 * 1.5);
    // gelo: 10 pessoas × 0,5 kg × 1,5 = 7,5 kg → 2 sacos de 5 kg
    expect(item(r, "gelo")?.compra).toBe("2 sacos de 5 kg");
  });

  it("destilado: 1 garrafa a cada 10 que bebem, arredondado para cima", () => {
    const r = calcularBebidas(base({ adultosBebem: 11, bebidas: { ...BEBIDAS_PADRAO, destilado: true } }));
    expect(item(r, "destilado")?.compra).toBe("2 garrafas de 1 L");
  });

  it("tudo desmarcado: nenhum item, nem gelo", () => {
    const r = calcularBebidas(
      base({
        adultosBebem: 5,
        bebidas: { cerveja: false, refrigerante: false, agua: false, suco: false, destilado: false },
      }),
    );
    expect(r.itens).toEqual([]);
    expect(r.custoTotal).toBe(0);
  });
});
