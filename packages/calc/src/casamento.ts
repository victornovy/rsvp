import type { CalcItem, CalcResult, PublicoDividido } from "./types";
import { PRECOS } from "./precos";
import { pacotes, paraCima, redistribuir } from "./arredondar";
import { formatDecimal, formatInt, plural } from "./format";
import { flags, inteiro, opcao, registro } from "./normalizar";
import {
  FRACAO_ADULTOS_QUE_BEBEM,
  HORAS_MAX,
  HORAS_MIN,
  itensBebidas,
  somaCustos,
  type BebidasInput,
} from "./bebidas";
import { itemBolo, itemDocinhos, itemSalgados, unidadesCompradas } from "./buffet";
import { destaqueBuffet } from "./festaInfantil";

// --- constantes (referências de mercado; ajuste aqui) ----------------------

/** Coquetel volante: os salgados são a refeição. */
export const COQUETEL_SALGADOS = { adulto: 15, crianca: 8 } as const;
/** Jantar: salgados só de entrada, por pessoa. */
export const JANTAR_SALGADOS_POR_PESSOA = 6;
/** Prato principal, por adulto (g); criança come a metade. */
export const JANTAR_G = { proteina: 250, acompanhamentos: 200, salada: 100 } as const;
export const JANTAR_MULT_CRIANCA = 0.5;
export const CASAMENTO_DOCINHOS_POR_PESSOA = 5;
export const BEM_CASADOS_POR_CONVIDADO = 1.5;
export const CASAMENTO_BOLO_G_POR_PESSOA = 100;
/** Espumante para o brinde: 1 garrafa de 750 ml para cada tantos adultos. */
export const ADULTOS_POR_ESPUMANTE = 6;

export const FORMATOS = ["coquetel", "jantar"] as const;
export type Formato = (typeof FORMATOS)[number];

export interface CasamentoInput {
  adultos: number;
  criancas: number;
  formato: Formato;
  horas: number;
  itens: {
    salgados: boolean;
    docinhos: boolean;
    bolo: boolean;
    bemCasados: boolean;
    bebidas: boolean;
    espumante: boolean;
  };
}

const ITENS_PADRAO: CasamentoInput["itens"] = {
  salgados: true,
  docinhos: true,
  bolo: true,
  bemCasados: true,
  bebidas: true,
  espumante: true,
};

/** N convidados: 90% adultos. */
export function casamentoPadrao(convidados = 100): CasamentoInput {
  const criancas = Math.round(convidados * 0.1);
  return {
    adultos: convidados - criancas,
    criancas,
    formato: "coquetel",
    horas: 5,
    itens: { ...ITENS_PADRAO },
  };
}

export function normalizarCasamento(valor: unknown): CasamentoInput {
  const v = registro(valor);
  return {
    adultos: inteiro(v.adultos, 0),
    criancas: inteiro(v.criancas, 0),
    formato: opcao(v.formato, FORMATOS, "coquetel"),
    horas: inteiro(v.horas, 5, HORAS_MIN, HORAS_MAX),
    itens: flags(v.itens, ITENS_PADRAO),
  };
}

export function pessoasCasamento(input: CasamentoInput): number {
  return input.adultos + input.criancas;
}

export function ajustarCasamento(
  input: CasamentoInput,
  total: number,
  dividido?: PublicoDividido,
): CasamentoInput {
  if (dividido) return { ...input, adultos: dividido.adultos, criancas: dividido.criancas };
  const [adultos, criancas] = redistribuir(total, [input.adultos, input.criancas]);
  return { ...input, adultos, criancas };
}

export function bebidasDoCasamento(input: CasamentoInput): BebidasInput {
  const adultosBebem = Math.round(input.adultos * FRACAO_ADULTOS_QUE_BEBEM);
  return {
    adultosBebem,
    adultosNaoBebem: input.adultos - adultosBebem,
    criancas: input.criancas,
    horas: input.horas,
    calor: false,
    bebidas: { cerveja: true, refrigerante: true, agua: true, suco: input.criancas > 0, destilado: true },
  };
}

export function salgadosCasamento(input: CasamentoInput): number {
  if (input.formato === "jantar") return pessoasCasamento(input) * JANTAR_SALGADOS_POR_PESSOA;
  return input.adultos * COQUETEL_SALGADOS.adulto + input.criancas * COQUETEL_SALGADOS.crianca;
}

export function calcularCasamento(input: CasamentoInput): CalcResult {
  const pessoas = pessoasCasamento(input);
  const itens: CalcItem[] = [];
  const push = (item: CalcItem | null) => {
    if (item) itens.push(item);
  };

  const salgados = input.itens.salgados ? salgadosCasamento(input) : 0;
  const docinhos = input.itens.docinhos ? pessoas * CASAMENTO_DOCINHOS_POR_PESSOA : 0;

  push(itemSalgados(salgados));

  if (input.formato === "jantar" && pessoas > 0) {
    const equivalentes = input.adultos + input.criancas * JANTAR_MULT_CRIANCA;
    const pratos: Array<{ id: keyof typeof JANTAR_G; nome: string; preco: number }> = [
      { id: "proteina", nome: "Prato principal (carne, frango ou peixe)", preco: PRECOS.proteinaKg },
      { id: "acompanhamentos", nome: "Acompanhamentos (arroz, massa, batatas)", preco: PRECOS.acompanhamentoKg },
      { id: "salada", nome: "Salada", preco: PRECOS.saladaKg },
    ];
    for (const prato of pratos) {
      const g = equivalentes * JANTAR_G[prato.id];
      const compraG = paraCima(g, 500);
      itens.push({
        id: prato.id,
        categoria: "Jantar",
        nome: prato.nome,
        quantidade: g,
        unidadeBase: "g",
        compra: `${formatDecimal(compraG / 1000)} kg`,
        custoEstimado: (compraG / 1000) * prato.preco,
      });
    }
  }

  push(itemDocinhos(docinhos));
  if (input.itens.bemCasados && pessoas > 0) {
    const un = Math.ceil(pessoas * BEM_CASADOS_POR_CONVIDADO - 1e-9);
    itens.push({
      id: "bem-casados",
      categoria: "Salgados e doces",
      nome: "Bem-casados",
      quantidade: un,
      unidadeBase: "un",
      compra: `${formatInt(un)} unidades`,
      custoEstimado: un * PRECOS.bemCasadoUn,
    });
  }
  if (input.itens.bolo) push(itemBolo(pessoas * CASAMENTO_BOLO_G_POR_PESSOA));

  if (input.itens.espumante && input.adultos > 0) {
    const garrafas = pacotes(input.adultos, ADULTOS_POR_ESPUMANTE);
    itens.push({
      id: "espumante",
      categoria: "Bebidas",
      nome: "Espumante para o brinde",
      quantidade: garrafas * 750,
      unidadeBase: "ml",
      compra: plural(garrafas, "garrafa de 750 ml", "garrafas de 750 ml"),
      custoEstimado: garrafas * PRECOS.espumanteGarrafa750,
    });
  }
  if (input.itens.bebidas) itens.push(...itensBebidas(bebidasDoCasamento(input)));

  const custoTotal = somaCustos(itens);
  return {
    tipo: "casamento",
    pessoas,
    itens,
    custoTotal,
    custoPorPessoa: pessoas > 0 ? custoTotal / pessoas : 0,
    destaque: destaqueBuffet(unidadesCompradas(salgados), unidadesCompradas(docinhos), pessoas),
  };
}
