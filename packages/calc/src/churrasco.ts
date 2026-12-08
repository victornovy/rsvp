import type { CalcItem, CalcResult, PublicoDividido } from "./types";
import { PRECOS } from "./precos";
import { melhorCombinacao, pacotes, paraCima, redistribuir } from "./arredondar";
import { formatDecimal, formatInt, formatPeso, plural } from "./format";
import { booleano, flags, inteiro, opcao, registro } from "./normalizar";
import { FRACAO_ADULTOS_QUE_BEBEM, itensBebidas, somaCustos, type BebidasInput } from "./bebidas";

// --- constantes (referências de mercado; ajuste aqui) ----------------------

/** Carne total (todas as carnes somadas) por pessoa, em gramas. */
export const CARNE_G = { homem: 500, mulher: 350, crianca: 200 } as const;
export const MULT_DURACAO = { ate4h: 1, mais4h: 1.2 } as const;
export const MULT_PERFIL = { pouco: 0.85, normal: 1, muito: 1.2 } as const;
/** Pesos relativos para dividir a carne entre os tipos marcados. */
export const PESO_CARNE = { bovina: 50, linguica: 20, frango: 15, suina: 15 } as const;
/** Cada carne é comprada em múltiplos deste peso (g). */
export const PASSO_COMPRA_CARNE_G = 500;
export const PAO_DE_ALHO_POR_ADULTO = 1.5;
export const PAO_DE_ALHO_PACOTE = 5;
export const QUEIJO_COALHO_POR_ADULTO = 1;
export const QUEIJO_COALHO_PACOTE = 7;
export const FAROFA_G_POR_PESSOA = 50;
export const FAROFA_PACOTE_G = 500;
export const VINAGRETE_G_POR_PESSOA = 60;
/** Carvão: 1 kg por kg de carne. */
export const CARVAO_KG_POR_KG_CARNE = 1;
export const SAL_GROSSO_G_POR_KG_CARNE = 50;
export const SAL_GROSSO_PACOTE_G = 1000;
/** Horas de festa usadas nas bebidas para cada faixa de duração. */
export const HORAS_DURACAO = { ate4h: 4, mais4h: 6 } as const;

export const DURACOES = ["ate4h", "mais4h"] as const;
export const PERFIS = ["pouco", "normal", "muito"] as const;
export type Duracao = (typeof DURACOES)[number];
export type Perfil = (typeof PERFIS)[number];
export type Carne = keyof typeof PESO_CARNE;

export const NOME_CARNE: Record<Carne, string> = {
  bovina: "Carne bovina (picanha, fraldinha, maminha…)",
  linguica: "Linguiça",
  frango: "Frango (coxinha da asa, coração…)",
  suina: "Carne suína (costela, panceta…)",
};

const PRECO_CARNE_KG: Record<Carne, number> = {
  bovina: PRECOS.carneBovinaKg,
  linguica: PRECOS.linguicaKg,
  frango: PRECOS.frangoKg,
  suina: PRECOS.carneSuinaKg,
};

export interface ChurrascoInput {
  homens: number;
  mulheres: number;
  criancas: number;
  duracao: Duracao;
  perfil: Perfil;
  carnes: Record<Carne, boolean>;
  extras: { paoDeAlho: boolean; queijoCoalho: boolean; farofa: boolean; vinagrete: boolean };
  bebidas: boolean;
  /** Só vale com `bebidas`: dia quente aumenta cerveja, água e gelo. */
  calor: boolean;
}

const CARNES_PADRAO: ChurrascoInput["carnes"] = { bovina: true, linguica: true, frango: true, suina: false };
const EXTRAS_PADRAO: ChurrascoInput["extras"] = {
  paoDeAlho: true,
  queijoCoalho: true,
  farofa: true,
  vinagrete: true,
};

/** Estado inicial para N pessoas: metade homens, metade mulheres, sem crianças. */
export function churrascoPadrao(pessoas = 20): ChurrascoInput {
  const homens = Math.ceil(pessoas / 2);
  return {
    homens,
    mulheres: pessoas - homens,
    criancas: 0,
    duracao: "ate4h",
    perfil: "normal",
    carnes: { ...CARNES_PADRAO },
    extras: { ...EXTRAS_PADRAO },
    bebidas: true,
    calor: false,
  };
}

export function normalizarChurrasco(valor: unknown): ChurrascoInput {
  const v = registro(valor);
  return {
    homens: inteiro(v.homens, 0),
    mulheres: inteiro(v.mulheres, 0),
    criancas: inteiro(v.criancas, 0),
    duracao: opcao(v.duracao, DURACOES, "ate4h"),
    perfil: opcao(v.perfil, PERFIS, "normal"),
    carnes: flags(v.carnes, CARNES_PADRAO),
    extras: flags(v.extras, EXTRAS_PADRAO),
    bebidas: booleano(v.bebidas, true),
    calor: booleano(v.calor, false),
  };
}

export function pessoasChurrasco(input: ChurrascoInput): number {
  return input.homens + input.mulheres + input.criancas;
}

export function ajustarChurrasco(
  input: ChurrascoInput,
  total: number,
  dividido?: PublicoDividido,
): ChurrascoInput {
  if (dividido) {
    const [homens, mulheres] = redistribuir(dividido.adultos, [input.homens, input.mulheres]);
    return { ...input, homens, mulheres, criancas: dividido.criancas };
  }
  const [homens, mulheres, criancas] = redistribuir(total, [input.homens, input.mulheres, input.criancas]);
  return { ...input, homens, mulheres, criancas };
}

/** Gramas de carne no total (antes de arredondar para a compra). */
export function carneTotalG(input: ChurrascoInput): number {
  const base =
    input.homens * CARNE_G.homem + input.mulheres * CARNE_G.mulher + input.criancas * CARNE_G.crianca;
  return base * MULT_DURACAO[input.duracao] * MULT_PERFIL[input.perfil];
}

/** Bebidas embutidas no churrasco: parte dos adultos bebe álcool. */
export function bebidasDoChurrasco(input: ChurrascoInput): BebidasInput {
  const adultos = input.homens + input.mulheres;
  const adultosBebem = Math.round(adultos * FRACAO_ADULTOS_QUE_BEBEM);
  return {
    adultosBebem,
    adultosNaoBebem: adultos - adultosBebem,
    criancas: input.criancas,
    horas: HORAS_DURACAO[input.duracao],
    calor: input.calor,
    bebidas: { cerveja: true, refrigerante: true, agua: true, suco: input.criancas > 0, destilado: false },
  };
}

export function calcularChurrasco(input: ChurrascoInput): CalcResult {
  const pessoas = pessoasChurrasco(input);
  const adultos = input.homens + input.mulheres;
  const itens: CalcItem[] = [];

  // Carnes: o total dividido entre os tipos marcados, pelos pesos relativos.
  const totalG = carneTotalG(input);
  const marcadas = (Object.keys(PESO_CARNE) as Carne[]).filter((c) => input.carnes[c]);
  const somaPesos = marcadas.reduce((acc, c) => acc + PESO_CARNE[c], 0);
  let carneCompradaKg = 0;
  for (const carne of marcadas) {
    const g = (totalG * PESO_CARNE[carne]) / somaPesos;
    if (g <= 0) continue;
    const compraG = paraCima(g, PASSO_COMPRA_CARNE_G);
    carneCompradaKg += compraG / 1000;
    itens.push({
      id: carne,
      categoria: "Carnes",
      nome: NOME_CARNE[carne],
      quantidade: g,
      unidadeBase: "g",
      compra: `${formatDecimal(compraG / 1000)} kg`,
      custoEstimado: (compraG / 1000) * PRECO_CARNE_KG[carne],
    });
  }
  const carneG = marcadas.length > 0 ? totalG : 0;

  // Acompanhamentos.
  if (input.extras.paoDeAlho && adultos > 0) {
    const un = Math.ceil(adultos * PAO_DE_ALHO_POR_ADULTO);
    const pct = pacotes(un, PAO_DE_ALHO_PACOTE);
    itens.push({
      id: "pao-de-alho",
      categoria: "Acompanhamentos",
      nome: "Pão de alho",
      quantidade: un,
      unidadeBase: "un",
      compra: `${plural(pct, "pacote", "pacotes")} com ${PAO_DE_ALHO_PACOTE}`,
      custoEstimado: pct * PRECOS.paoDeAlhoPacote5,
    });
  }
  if (input.extras.queijoCoalho && adultos > 0) {
    const un = Math.ceil(adultos * QUEIJO_COALHO_POR_ADULTO);
    const pct = pacotes(un, QUEIJO_COALHO_PACOTE);
    itens.push({
      id: "queijo-coalho",
      categoria: "Acompanhamentos",
      nome: "Queijo coalho (espeto)",
      quantidade: un,
      unidadeBase: "un",
      compra: `${plural(pct, "pacote", "pacotes")} com ${QUEIJO_COALHO_PACOTE} espetos`,
      custoEstimado: pct * PRECOS.queijoCoalhoPacote7,
    });
  }
  if (input.extras.farofa && pessoas > 0) {
    const g = pessoas * FAROFA_G_POR_PESSOA;
    const pct = pacotes(g, FAROFA_PACOTE_G);
    itens.push({
      id: "farofa",
      categoria: "Acompanhamentos",
      nome: "Farofa pronta",
      quantidade: g,
      unidadeBase: "g",
      compra: plural(pct, "pacote de 500 g", "pacotes de 500 g"),
      custoEstimado: pct * PRECOS.farofaPacote500g,
    });
  }
  if (input.extras.vinagrete && pessoas > 0) {
    const g = pessoas * VINAGRETE_G_POR_PESSOA;
    itens.push({
      id: "vinagrete",
      categoria: "Acompanhamentos",
      nome: "Vinagrete (tomate, cebola, pimentão)",
      quantidade: g,
      unidadeBase: "g",
      compra: `${formatPeso(paraCima(g, 100))} de legumes`,
      custoEstimado: (paraCima(g, 100) / 1000) * PRECOS.vinagreteKg,
    });
  }

  // Churrasqueira: carvão e sal grosso, pela carne comprada.
  if (carneCompradaKg > 0) {
    const carvaoKg = Math.ceil(carneCompradaKg * CARVAO_KG_POR_KG_CARNE - 1e-9);
    const combo = melhorCombinacao(carvaoKg, [
      { tamanho: 5, preco: PRECOS.carvaoSaco5kg },
      { tamanho: 3, preco: PRECOS.carvaoSaco3kg },
    ]);
    const [sacos5, sacos3] = combo.quantidades;
    const partes = [
      sacos5 > 0 ? plural(sacos5, "saco de 5 kg", "sacos de 5 kg") : null,
      sacos3 > 0 ? plural(sacos3, "saco de 3 kg", "sacos de 3 kg") : null,
    ].filter(Boolean);
    itens.push({
      id: "carvao",
      categoria: "Churrasqueira",
      nome: "Carvão",
      quantidade: carvaoKg * 1000,
      unidadeBase: "g",
      compra: partes.join(" + "),
      custoEstimado: combo.custo,
    });

    const salG = carneCompradaKg * SAL_GROSSO_G_POR_KG_CARNE;
    const pct = pacotes(salG, SAL_GROSSO_PACOTE_G);
    itens.push({
      id: "sal-grosso",
      categoria: "Churrasqueira",
      nome: "Sal grosso",
      quantidade: salG,
      unidadeBase: "g",
      compra: plural(pct, "pacote de 1 kg", "pacotes de 1 kg"),
      custoEstimado: pct * PRECOS.salGrossoPacote1kg,
    });
  }

  if (input.bebidas) itens.push(...itensBebidas(bebidasDoChurrasco(input)));

  const custoTotal = somaCustos(itens);
  return {
    tipo: "churrasco",
    pessoas,
    itens,
    custoTotal,
    custoPorPessoa: pessoas > 0 ? custoTotal / pessoas : 0,
    destaque: `${formatPeso(arredondarDestaque(carneG))} de carne para ${formatInt(pessoas)} ${pessoas === 1 ? "pessoa" : "pessoas"}`,
  };
}

/** O destaque mostra a carne com uma casa decimal, arredondada para 100 g. */
function arredondarDestaque(g: number): number {
  return Math.round(g / 100) * 100;
}
