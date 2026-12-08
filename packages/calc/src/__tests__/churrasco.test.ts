import { describe, expect, it } from "vitest";
import {
  ajustarChurrasco,
  calcularChurrasco,
  carneTotalG,
  churrascoPadrao,
  normalizarChurrasco,
  type ChurrascoInput,
} from "../churrasco";

const base = (parcial: Partial<ChurrascoInput> = {}): ChurrascoInput => ({
  ...churrascoPadrao(0),
  homens: 0,
  mulheres: 0,
  criancas: 0,
  bebidas: false,
  ...parcial,
});
const item = (r: ReturnType<typeof calcularChurrasco>, id: string) => r.itens.find((i) => i.id === id);

describe("churrasco", () => {
  it("só adultos: 10 homens e 10 mulheres = 8,5 kg", () => {
    const r = calcularChurrasco(base({ homens: 10, mulheres: 10 }));
    expect(carneTotalG(base({ homens: 10, mulheres: 10 }))).toBe(8500);
    expect(r.destaque).toBe("8,5 kg de carne para 20 pessoas");
    expect(r.pessoas).toBe(20);
    // bovina 50/85 de 8,5 kg = 5 kg; linguiça 2 kg; frango 1,5 kg
    expect(item(r, "bovina")?.quantidade).toBeCloseTo(5000);
    expect(item(r, "linguica")?.quantidade).toBeCloseTo(2000);
    expect(item(r, "frango")?.quantidade).toBeCloseTo(1500);
    expect(item(r, "suina")).toBeUndefined();
    // 2 pães de alho e queijo por adulto → 30 pães (6 pacotes), 20 queijos (3 pacotes)
    expect(item(r, "pao-de-alho")?.compra).toBe("6 pacotes com 5");
    expect(item(r, "queijo-coalho")?.compra).toBe("3 pacotes com 7 espetos");
  });

  it("só crianças: 200 g cada, sem pão de alho nem queijo (são por adulto)", () => {
    const r = calcularChurrasco(base({ criancas: 10 }));
    expect(r.destaque).toBe("2 kg de carne para 10 pessoas");
    expect(item(r, "pao-de-alho")).toBeUndefined();
    expect(item(r, "queijo-coalho")).toBeUndefined();
    expect(item(r, "farofa")?.quantidade).toBe(500);
  });

  it("itens desmarcados somem; sem carne, sem carvão nem sal", () => {
    const r = calcularChurrasco(
      base({
        homens: 5,
        carnes: { bovina: false, linguica: false, frango: false, suina: false },
        extras: { paoDeAlho: false, queijoCoalho: false, farofa: false, vinagrete: false },
      }),
    );
    expect(r.itens).toEqual([]);
    expect(r.custoTotal).toBe(0);
    expect(r.destaque).toBe("0 g de carne para 5 pessoas");
  });

  it("só uma carne marcada recebe o total", () => {
    const r = calcularChurrasco(
      base({ homens: 4, carnes: { bovina: false, linguica: false, frango: false, suina: true } }),
    );
    expect(item(r, "suina")?.quantidade).toBeCloseTo(2000);
    expect(r.itens.filter((i) => i.categoria === "Carnes")).toHaveLength(1);
  });

  it("multiplicadores combinados: >4h (×1,2) e come muito (×1,2)", () => {
    const input = base({ homens: 10, duracao: "mais4h", perfil: "muito" });
    expect(carneTotalG(input)).toBeCloseTo(5000 * 1.2 * 1.2);
    const pouco = base({ homens: 10, perfil: "pouco" });
    expect(carneTotalG(pouco)).toBeCloseTo(4250);
  });

  it("arredonda carne em 0,5 kg e carvão na combinação de sacos mais barata", () => {
    // 3 homens = 1,5 kg; só bovina → 1,5 kg; carvão 2 kg → 1 saco de 3 kg
    const r = calcularChurrasco(
      base({ homens: 3, carnes: { bovina: true, linguica: false, frango: false, suina: false } }),
    );
    expect(item(r, "bovina")?.compra).toBe("1,5 kg");
    expect(item(r, "carvao")?.compra).toBe("1 saco de 3 kg");
    expect(item(r, "sal-grosso")?.compra).toBe("1 pacote de 1 kg");
    // 9 kg de carne → 2 sacos de 5 kg
    const grande = calcularChurrasco(base({ homens: 10, mulheres: 10 }));
    expect(item(grande, "carvao")?.compra).toBe("2 sacos de 5 kg");
  });

  it("bebidas embutidas usam a calculadora de bebidas", () => {
    const r = calcularChurrasco(base({ homens: 10, mulheres: 10, bebidas: true }));
    expect(item(r, "cerveja")).toBeDefined();
    expect(item(r, "gelo")).toBeDefined();
    expect(item(r, "suco")).toBeUndefined();
    const comCriancas = calcularChurrasco(base({ homens: 10, criancas: 4, bebidas: true }));
    expect(item(comCriancas, "suco")).toBeDefined();
  });

  it("custo total soma os itens e o custo por pessoa divide", () => {
    const r = calcularChurrasco(base({ homens: 10, mulheres: 10, bebidas: true }));
    const soma = r.itens.reduce((acc, i) => acc + i.custoEstimado, 0);
    expect(r.custoTotal).toBeCloseTo(soma, 2);
    expect(r.custoPorPessoa).toBeCloseTo(r.custoTotal / 20, 5);
    expect(r.itens.every((i) => Number.isInteger(Math.round(i.custoEstimado * 100)))).toBe(true);
  });

  it("normalizar saneia entrada externa", () => {
    const n = normalizarChurrasco({ homens: "12", mulheres: -3, criancas: 1e9, duracao: "x", carnes: { bovina: "sim" } });
    expect(n.homens).toBe(12);
    expect(n.mulheres).toBe(0);
    expect(n.criancas).toBe(5000);
    expect(n.duracao).toBe("ate4h");
    expect(n.carnes.bovina).toBe(true);
  });

  it("ajustar leva para outro total mantendo proporções", () => {
    const a = ajustarChurrasco(base({ homens: 10, mulheres: 10, criancas: 5 }), 18);
    expect(a.homens + a.mulheres + a.criancas).toBe(18);
    const d = ajustarChurrasco(base({ homens: 6, mulheres: 4 }), 0, { adultos: 15, criancas: 3 });
    expect(d).toMatchObject({ homens: 9, mulheres: 6, criancas: 3 });
  });
});
