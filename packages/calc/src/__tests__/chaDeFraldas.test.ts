import { describe, expect, it } from "vitest";
import {
  calcularChaDeFraldas,
  faixasDeNome,
  normalizarChaDeFraldas,
  pacotesPorTamanho,
  textoLembrete,
  type ChaDeFraldasInput,
} from "../chaDeFraldas";

const base = (parcial: Partial<ChaDeFraldasInput> = {}): ChaDeFraldasInput => ({
  convidados: 30,
  levamFralda: 30,
  evitar: [],
  comida: false,
  ...parcial,
});

describe("chá de fraldas", () => {
  it("distribui pela referência e soma exatamente quem leva fralda", () => {
    expect(pacotesPorTamanho(base())).toEqual({ RN: 3, P: 8, M: 11, G: 7, XG: 1 });
    const r = calcularChaDeFraldas(base());
    expect(r.destaque).toBe("11 pacotes de M, 8 de P e 7 de G");
    expect(r.custoTotal).toBe(0); // fraldas são presente
  });

  it("pular RN redistribui proporcionalmente", () => {
    const p = pacotesPorTamanho(base({ evitar: ["RN"] }));
    expect(p.RN).toBe(0);
    expect(p.P + p.M + p.G + p.XG).toBe(30);
    expect(p.M).toBeGreaterThan(11);
  });

  it("nem todos levam fralda", () => {
    const p = pacotesPorTamanho(base({ levamFralda: 10 }));
    expect(Object.values(p).reduce((a, b) => a + b, 0)).toBe(10);
  });

  it("faixas de nome cobrem A–Z, contínuas, uma por tamanho pedido", () => {
    const faixas = faixasDeNome(base({ evitar: ["RN"] }));
    expect(faixas.map((f) => f.tamanho)).toEqual(["P", "M", "G", "XG"]);
    expect(faixas[0].de).toBe("A");
    expect(faixas[faixas.length - 1].ate).toBe("Z");
    for (let i = 1; i < faixas.length; i += 1) {
      expect(faixas[i].de.charCodeAt(0)).toBe(faixas[i - 1].ate.charCodeAt(0) + 1);
    }
    expect(textoLembrete(base())).toContain("fralda tamanho M + mimo");
  });

  it("com comida: salgados, doces, bolo e bebidas entram no custo", () => {
    const r = calcularChaDeFraldas(base({ comida: true }));
    expect(r.itens.find((i) => i.id === "salgados")?.quantidade).toBe(300);
    expect(r.itens.find((i) => i.id === "docinhos")?.quantidade).toBe(120);
    expect(r.custoTotal).toBeGreaterThan(0);
  });

  it("normalizar não deixa evitar todos os tamanhos nem levar mais que os convidados", () => {
    const n = normalizarChaDeFraldas({ convidados: 10, levamFralda: 50, evitar: ["RN", "P", "M", "G", "XG"] });
    expect(n.levamFralda).toBe(10);
    expect(n.evitar).toEqual([]);
  });
});
