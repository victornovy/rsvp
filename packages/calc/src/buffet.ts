import type { CalcItem } from "./types";
import { PRECOS } from "./precos";
import { MEIO_CENTO, melhorCombinacao, paraCentos, paraCima } from "./arredondar";
import { formatCentos, formatDecimal, formatInt, plural } from "./format";

/**
 * Itens de buffet comuns à festa infantil, ao casamento e ao chá de fraldas:
 * salgados e doces em centos, bolo em kg, descartáveis em pacotes.
 */

export const BOLO_PASSO_G = 500;

export function itemSalgados(unidades: number): CalcItem | null {
  if (unidades <= 0) return null;
  const compra = paraCentos(unidades);
  return {
    id: "salgados",
    categoria: "Salgados e doces",
    nome: "Salgados (fritos e assados)",
    quantidade: unidades,
    unidadeBase: "un",
    compra: `${formatCentos(compra)} (${formatInt(compra)} un)`,
    custoEstimado: (compra / 100) * PRECOS.salgadoCento,
  };
}

export function itemDocinhos(unidades: number): CalcItem | null {
  if (unidades <= 0) return null;
  const compra = paraCentos(unidades);
  return {
    id: "docinhos",
    categoria: "Salgados e doces",
    nome: "Docinhos (brigadeiro, beijinho…)",
    quantidade: unidades,
    unidadeBase: "un",
    compra: `${formatCentos(compra)} (${formatInt(compra)} un)`,
    custoEstimado: (compra / 100) * PRECOS.docinhoCento,
  };
}

export function itemBolo(gramas: number): CalcItem | null {
  if (gramas <= 0) return null;
  const compraG = paraCima(gramas, BOLO_PASSO_G);
  return {
    id: "bolo",
    categoria: "Salgados e doces",
    nome: "Bolo",
    quantidade: gramas,
    unidadeBase: "g",
    compra: `bolo de ${formatDecimal(compraG / 1000)} kg`,
    custoEstimado: (compraG / 1000) * PRECOS.boloKg,
  };
}

/** Quantas unidades a compra arredondada em centos rende (para o destaque). */
export function unidadesCompradas(unidades: number): number {
  return unidades > 0 ? paraCentos(unidades) : 0;
}

export { MEIO_CENTO };

/** Descartáveis por pessoa. */
export const DESCARTAVEIS_POR_PESSOA = { copos: 3, pratinhos: 2, guardanapos: 5, garfinhos: 2 } as const;

const DESCARTAVEIS: Array<{
  id: keyof typeof DESCARTAVEIS_POR_PESSOA;
  nome: string;
  preco50: number;
  preco100: number;
}> = [
  { id: "copos", nome: "Copos descartáveis", preco50: PRECOS.copoPacote50, preco100: PRECOS.copoPacote100 },
  { id: "pratinhos", nome: "Pratinhos", preco50: PRECOS.pratinhoPacote50, preco100: PRECOS.pratinhoPacote100 },
  { id: "guardanapos", nome: "Guardanapos", preco50: PRECOS.guardanapoPacote50, preco100: PRECOS.guardanapoPacote100 },
  { id: "garfinhos", nome: "Garfinhos", preco50: PRECOS.garfinhoPacote50, preco100: PRECOS.garfinhoPacote100 },
];

/** Descartáveis em pacotes de 50 e 100, na combinação mais barata. */
export function itensDescartaveis(pessoas: number): CalcItem[] {
  if (pessoas <= 0) return [];
  return DESCARTAVEIS.map((d) => {
    const un = pessoas * DESCARTAVEIS_POR_PESSOA[d.id];
    const combo = melhorCombinacao(un, [
      { tamanho: 100, preco: d.preco100 },
      { tamanho: 50, preco: d.preco50 },
    ]);
    const [p100, p50] = combo.quantidades;
    const partes = [
      p100 > 0 ? plural(p100, "pacote de 100", "pacotes de 100") : null,
      p50 > 0 ? plural(p50, "pacote de 50", "pacotes de 50") : null,
    ].filter(Boolean);
    return {
      id: d.id,
      categoria: "Descartáveis",
      nome: d.nome,
      quantidade: un,
      unidadeBase: "un" as const,
      compra: partes.join(" + "),
      custoEstimado: combo.custo,
    };
  });
}
