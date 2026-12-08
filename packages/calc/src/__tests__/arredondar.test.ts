import { describe, expect, it } from "vitest";
import { dividirProporcional, melhorCombinacao, pacotes, paraCentos, paraCima, redistribuir } from "../arredondar";
import { formatCentos, formatPeso, formatVolume } from "../format";

describe("arredondar", () => {
  it("pacotes arredonda para cima e zero é zero", () => {
    expect(pacotes(0, 12)).toBe(0);
    expect(pacotes(1, 12)).toBe(1);
    expect(pacotes(12, 12)).toBe(1);
    expect(pacotes(13, 12)).toBe(2);
    // sem erro de ponto flutuante: 0,1 + 0,2 kg em sacos de 0,3
    expect(pacotes(0.1 + 0.2, 0.3)).toBe(1);
  });

  it("paraCima e paraCentos", () => {
    expect(paraCima(4250, 500)).toBe(4500);
    expect(paraCima(5000, 500)).toBe(5000);
    expect(paraCentos(208)).toBe(250);
    expect(paraCentos(1)).toBe(50);
    expect(paraCentos(0)).toBe(0);
  });

  it("melhorCombinacao escolhe a mais barata que cobre", () => {
    const sacos = [
      { tamanho: 5, preco: 32 },
      { tamanho: 3, preco: 22 },
    ];
    // 9 kg: 2×5 (64) é mais barato que 3×3 (66) e que 5+3+3 (76)
    expect(melhorCombinacao(9, sacos)).toMatchObject({ quantidades: [2, 0], total: 10, custo: 64 });
    // 3 kg: um saco de 3 (22) em vez de um de 5 (32)
    expect(melhorCombinacao(3, sacos)).toMatchObject({ quantidades: [0, 1], custo: 22 });
    // 8 kg: 5 + 3 (54) em vez de 2×5 (64)
    expect(melhorCombinacao(8, sacos)).toMatchObject({ quantidades: [1, 1], custo: 54 });
    expect(melhorCombinacao(0, sacos)).toMatchObject({ quantidades: [0, 0], custo: 0 });
  });

  it("dividirProporcional soma exatamente o total", () => {
    expect(dividirProporcional(30, [10, 25, 35, 25, 5])).toEqual([3, 8, 11, 7, 1]);
    const partes = dividirProporcional(7, [1, 1, 1]);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(7);
    expect(redistribuir(10, [0, 0])).toEqual([10, 0]);
  });

  it("formatação pt-BR", () => {
    expect(formatPeso(850)).toBe("850 g");
    expect(formatPeso(8500)).toBe("8,5 kg");
    expect(formatVolume(12600)).toBe("12,6 L");
    expect(formatCentos(250)).toBe("2 centos e meio");
    expect(formatCentos(50)).toBe("meio cento");
    expect(formatCentos(100)).toBe("1 cento");
  });
});
