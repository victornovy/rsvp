import type { CalcResult, CalcTipo, PublicoDividido } from "./types";
import {
  ajustarChurrasco,
  calcularChurrasco,
  churrascoPadrao,
  normalizarChurrasco,
  pessoasChurrasco,
  type ChurrascoInput,
} from "./churrasco";
import {
  ajustarFestaInfantil,
  calcularFestaInfantil,
  festaInfantilPadrao,
  normalizarFestaInfantil,
  pessoasFestaInfantil,
  type FestaInfantilInput,
} from "./festaInfantil";
import {
  ajustarBebidas,
  bebidasPadrao,
  calcularBebidas,
  normalizarBebidas,
  pessoasBebidas,
  type BebidasInput,
} from "./bebidas";
import {
  calcularComparecimento,
  comparecimentoPadrao,
  normalizarComparecimento,
  NOME_EVENTO,
  type ComparecimentoInput,
  type ComparecimentoResult,
} from "./comparecimento";
import {
  ajustarCasamento,
  calcularCasamento,
  casamentoPadrao,
  normalizarCasamento,
  pessoasCasamento,
  type CasamentoInput,
} from "./casamento";
import {
  ajustarChaDeFraldas,
  calcularChaDeFraldas,
  chaDeFraldasPadrao,
  normalizarChaDeFraldas,
  pessoasChaDeFraldas,
  type ChaDeFraldasInput,
} from "./chaDeFraldas";

export interface InputDe {
  churrasco: ChurrascoInput;
  "festa-infantil": FestaInfantilInput;
  bebidas: BebidasInput;
  comparecimento: ComparecimentoInput;
  casamento: CasamentoInput;
  "cha-de-fraldas": ChaDeFraldasInput;
}

export type ResultadoDe = { [K in CalcTipo]: K extends "comparecimento" ? ComparecimentoResult : CalcResult };

/** Estado de uma calculadora: o que vai no deep link e em `events.calc_snapshot`. */
export type CalcEstado = { [K in CalcTipo]: { tipo: K; input: InputDe[K] } }[CalcTipo];

export interface Definicao<I, R> {
  /** Entrada inicial para N pessoas/convidados. */
  padrao(pessoas?: number): I;
  /** Entrada saneada a partir de qualquer valor (nunca lança). */
  normalizar(valor: unknown): I;
  pessoas(input: I): number;
  /** Mesmo cálculo para outro número de pessoas (mantém as proporções). */
  ajustar(input: I, total: number, dividido?: PublicoDividido): I;
  calcular(input: I): R;
}

export const CALCULADORAS: { [K in CalcTipo]: Definicao<InputDe[K], ResultadoDe[K]> } = {
  churrasco: {
    padrao: churrascoPadrao,
    normalizar: normalizarChurrasco,
    pessoas: pessoasChurrasco,
    ajustar: ajustarChurrasco,
    calcular: calcularChurrasco,
  },
  "festa-infantil": {
    padrao: festaInfantilPadrao,
    normalizar: normalizarFestaInfantil,
    pessoas: pessoasFestaInfantil,
    ajustar: ajustarFestaInfantil,
    calcular: calcularFestaInfantil,
  },
  bebidas: {
    padrao: bebidasPadrao,
    normalizar: normalizarBebidas,
    pessoas: pessoasBebidas,
    ajustar: ajustarBebidas,
    calcular: calcularBebidas,
  },
  comparecimento: {
    padrao: (n) => comparecimentoPadrao(n),
    normalizar: normalizarComparecimento,
    pessoas: (input) => input.convidados,
    ajustar: (input, total) => normalizarComparecimento({ ...input, convidados: total }),
    calcular: calcularComparecimento,
  },
  casamento: {
    padrao: casamentoPadrao,
    normalizar: normalizarCasamento,
    pessoas: pessoasCasamento,
    ajustar: ajustarCasamento,
    calcular: calcularCasamento,
  },
  "cha-de-fraldas": {
    padrao: chaDeFraldasPadrao,
    normalizar: normalizarChaDeFraldas,
    pessoas: pessoasChaDeFraldas,
    ajustar: ajustarChaDeFraldas,
    calcular: calcularChaDeFraldas,
  },
};

/** Nome curto de cada calculadora. */
export const NOME_CALC: Record<CalcTipo, string> = {
  churrasco: "Churrasco",
  "festa-infantil": "Festa infantil",
  bebidas: "Bebidas",
  comparecimento: "Quantos convidados vão",
  casamento: "Casamento",
  "cha-de-fraldas": "Chá de fraldas",
};

/** Caminho da calculadora no site de marketing. */
export const CAMINHO_CALC: Record<CalcTipo, string> = {
  churrasco: "/calculadoras/churrasco",
  "festa-infantil": "/calculadoras/festa-infantil",
  bebidas: "/calculadoras/bebidas",
  comparecimento: "/calculadoras/quantos-convidados-vao",
  casamento: "/calculadoras/casamento",
  "cha-de-fraldas": "/calculadoras/cha-de-fraldas",
};

// Os helpers abaixo recebem um estado da união e chamam a definição do mesmo
// tipo; o TypeScript não correlaciona `estado.tipo` com `estado.input` através
// do índice, daí o cast localizado.
type DefinicaoQualquer = Definicao<unknown, CalcResult | ComparecimentoResult>;
const definicao = (tipo: CalcTipo) => CALCULADORAS[tipo] as unknown as DefinicaoQualquer;

export function calcularEstado<E extends CalcEstado>(estado: E): ResultadoDe[E["tipo"]] {
  return definicao(estado.tipo).calcular(estado.input) as ResultadoDe[E["tipo"]];
}

export function pessoasDoEstado(estado: CalcEstado): number {
  return definicao(estado.tipo).pessoas(estado.input);
}

export function ajustarEstado<E extends CalcEstado>(estado: E, total: number, dividido?: PublicoDividido): E {
  return { ...estado, input: definicao(estado.tipo).ajustar(estado.input, total, dividido) } as E;
}

export type EstadoDe<K extends CalcTipo> = Extract<CalcEstado, { tipo: K }>;

export function estadoPadrao<K extends CalcTipo>(tipo: K, pessoas?: number): EstadoDe<K> {
  return { tipo, input: definicao(tipo).padrao(pessoas) } as EstadoDe<K>;
}

/** Título sugerido para o evento criado a partir da calculadora. */
export function tituloSugerido(estado: CalcEstado): string {
  switch (estado.tipo) {
    case "comparecimento":
      return NOME_EVENTO[estado.input.evento];
    case "bebidas":
      return "Festa";
    default:
      return NOME_CALC[estado.tipo];
  }
}
