import { describe, expect, it } from "vitest";
import { calcularFestaInfantil, festaInfantilPadrao, type FestaInfantilInput } from "../festaInfantil";

const base = (parcial: Partial<FestaInfantilInput> = {}): FestaInfantilInput => ({
  ...festaInfantilPadrao(0),
  adultos: 0,
  criancas: 0,
  ...parcial,
});
const item = (r: ReturnType<typeof calcularFestaInfantil>, id: string) => r.itens.find((i) => i.id === id);

describe("festa infantil", () => {
  it("só adultos: 12 salgados e 4 docinhos cada, em centos", () => {
    const r = calcularFestaInfantil(base({ adultos: 20 }));
    expect(item(r, "salgados")?.quantidade).toBe(240);
    expect(item(r, "salgados")?.compra).toBe("2 centos e meio (250 un)");
    expect(item(r, "docinhos")?.compra).toBe("1 cento (100 un)");
    expect(item(r, "suco")).toBeUndefined();
    expect(r.destaque).toBe("250 salgados e 100 docinhos para 20 convidados");
  });

  it("só crianças: 8 salgados e 6 docinhos, suco por criança", () => {
    const r = calcularFestaInfantil(base({ criancas: 10 }));
    expect(item(r, "salgados")?.quantidade).toBe(80);
    expect(item(r, "docinhos")?.quantidade).toBe(60);
    expect(item(r, "suco")?.quantidade).toBe(3000);
    expect(item(r, "bolo")?.compra).toBe("bolo de 1 kg");
  });

  it("5h ou mais: salgados ×1,15", () => {
    const r = calcularFestaInfantil(base({ adultos: 20, duracao: "5h" }));
    expect(item(r, "salgados")?.quantidade).toBe(Math.ceil(240 * 1.15));
  });

  it("itens desmarcados somem; em casa entram sacos de lixo", () => {
    const r = calcularFestaInfantil(
      base({
        adultos: 10,
        itens: { salgados: false, doces: false, bolo: true, bebidas: false, descartaveis: false },
      }),
    );
    expect(r.itens.map((i) => i.id)).toEqual(["bolo"]);
    expect(r.destaque).toBe("Lista de compras para 10 convidados");
    const casa = calcularFestaInfantil(base({ adultos: 31, local: "casa" }));
    expect(item(casa, "sacos-de-lixo")?.compra).toBe("2 pacotes com 10");
    const salao = calcularFestaInfantil(base({ adultos: 31, local: "salao" }));
    expect(item(salao, "sacos-de-lixo")).toBeUndefined();
  });

  it("descartáveis em pacotes de 50/100, o mais barato", () => {
    const r = calcularFestaInfantil(base({ adultos: 20 }));
    // copos: 60 → 1 pacote de 100 (R$ 10) é mais barato que 2 de 50 (R$ 12)
    expect(item(r, "copos")?.compra).toBe("1 pacote de 100");
    // pratinhos: 40 → 1 pacote de 50
    expect(item(r, "pratinhos")?.compra).toBe("1 pacote de 50");
  });
});
