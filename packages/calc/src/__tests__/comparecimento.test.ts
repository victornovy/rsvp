import { describe, expect, it } from "vitest";
import { calcularComparecimento, comparecimentoPadrao, normalizarComparecimento } from "../comparecimento";

describe("quantos convidados vão", () => {
  it("taxa base por tipo de evento, com faixa de ±5 p.p.", () => {
    const r = calcularComparecimento(comparecimentoPadrao(70, "casamento"));
    expect(r.estimativa).toBe(56);
    expect(r.minimo).toBe(52);
    expect(r.maximo).toBe(60);
    expect(r.faixa).toBe("entre 52 e 60 pessoas devem vir");
    expect(r.destaque).toBe("Cerca de 56 de 70 convidados devem comparecer");
    expect(r.calculadora).toBe("casamento");
  });

  it("antecedência: em cima da hora −10 p.p., muito cedo −5 p.p.", () => {
    const curta = calcularComparecimento({ ...comparecimentoPadrao(100, "churrasco"), antecedencia: "menos2" });
    expect(curta.estimativa).toBe(55);
    const longa = calcularComparecimento({ ...comparecimentoPadrao(100, "churrasco"), antecedencia: "mais4" });
    expect(longa.estimativa).toBe(60);
  });

  it("com confirmação: previsão por status", () => {
    const r = calcularComparecimento({
      ...comparecimentoPadrao(100, "aniversario"),
      usaConfirmacao: true,
      confirmados: 60,
      talvez: 10,
      recusaram: 10,
    });
    // 60×0,9 + 10×0,5 + 20×0,3 = 54 + 5 + 6
    expect(r.estimativa).toBe(65);
    expect(r.porStatus).toEqual({ confirmados: 60, talvez: 10, semResposta: 20, recusaram: 10 });
    expect(r.minimo).toBeLessThan(65);
    expect(r.maximo).toBeGreaterThan(65);
  });

  it("status não passam do total e a faixa nunca passa dos convidados", () => {
    const n = normalizarComparecimento({ convidados: 10, confirmados: 8, talvez: 8, recusaram: 8, usaConfirmacao: true });
    expect(n.confirmados + n.talvez + n.recusaram).toBeLessThanOrEqual(10);
    const r = calcularComparecimento({ ...n, confirmados: 10, talvez: 0, recusaram: 0 });
    expect(r.maximo).toBeLessThanOrEqual(10);
    expect(calcularComparecimento(comparecimentoPadrao(0)).estimativa).toBe(0);
  });
});
