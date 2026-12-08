import type { CalcTipoLista } from "./types";
import { formatInt } from "./format";
import { booleano, inteiro, opcao, registro } from "./normalizar";

// --- constantes (referências de mercado; ajuste aqui) ----------------------

export const EVENTOS = [
  "casamento",
  "aniversario",
  "festa-infantil",
  "churrasco",
  "cha",
  "formatura",
  "corporativo",
] as const;
export type TipoEvento = (typeof EVENTOS)[number];

export const NOME_EVENTO: Record<TipoEvento, string> = {
  casamento: "Casamento",
  aniversario: "Aniversário de adulto",
  "festa-infantil": "Festa infantil",
  churrasco: "Churrasco",
  cha: "Chá de bebê / fraldas",
  formatura: "Formatura",
  corporativo: "Evento corporativo",
};

/** Taxa base de comparecimento (convite sem confirmação de presença). */
export const TAXA_BASE: Record<TipoEvento, number> = {
  casamento: 0.8,
  aniversario: 0.7,
  "festa-infantil": 0.8,
  churrasco: 0.65,
  cha: 0.75,
  formatura: 0.85,
  corporativo: 0.7,
};

export const ANTECEDENCIAS = ["menos2", "2a4", "mais4"] as const;
export type Antecedencia = (typeof ANTECEDENCIAS)[number];
export const NOME_ANTECEDENCIA: Record<Antecedencia, string> = {
  menos2: "Menos de 2 semanas",
  "2a4": "De 2 a 4 semanas",
  mais4: "Mais de 4 semanas",
};
/** Ajuste na taxa, em pontos percentuais: convite em cima da hora ou esquecido. */
export const AJUSTE_ANTECEDENCIA: Record<Antecedencia, number> = { menos2: -0.1, "2a4": 0, mais4: -0.05 };
/** Margem da faixa sem confirmação: ± pontos percentuais. */
export const MARGEM_SEM_CONFIRMACAO = 0.05;

/** Com confirmação de presença: quanto de cada status costuma ir (mín., provável, máx.). */
export const TAXA_STATUS = {
  confirmados: { min: 0.85, provavel: 0.9, max: 0.95 },
  talvez: { min: 0.4, provavel: 0.5, max: 0.6 },
  semResposta: { min: 0.2, provavel: 0.3, max: 0.4 },
} as const;

/** Calculadora de comida sugerida para cada tipo de evento. */
export const CALCULADORA_DO_EVENTO: Record<TipoEvento, CalcTipoLista> = {
  casamento: "casamento",
  aniversario: "churrasco",
  "festa-infantil": "festa-infantil",
  churrasco: "churrasco",
  cha: "cha-de-fraldas",
  formatura: "bebidas",
  corporativo: "bebidas",
};

export interface ComparecimentoInput {
  evento: TipoEvento;
  convidados: number;
  antecedencia: Antecedencia;
  usaConfirmacao: boolean;
  /** Só com confirmação. Quem ainda não respondeu é o que sobra dos convidados. */
  confirmados: number;
  talvez: number;
  recusaram: number;
}

export function comparecimentoPadrao(convidados = 80, evento: TipoEvento = "casamento"): ComparecimentoInput {
  return {
    evento,
    convidados,
    antecedencia: "2a4",
    usaConfirmacao: false,
    confirmados: 0,
    talvez: 0,
    recusaram: 0,
  };
}

export function normalizarComparecimento(valor: unknown): ComparecimentoInput {
  const v = registro(valor);
  const convidados = inteiro(v.convidados, 0);
  // Os status não podem passar do total de convidados.
  const confirmados = Math.min(convidados, inteiro(v.confirmados, 0));
  const talvez = Math.min(convidados - confirmados, inteiro(v.talvez, 0));
  const recusaram = Math.min(convidados - confirmados - talvez, inteiro(v.recusaram, 0));
  return {
    evento: opcao(v.evento, EVENTOS, "casamento"),
    convidados,
    antecedencia: opcao(v.antecedencia, ANTECEDENCIAS, "2a4"),
    usaConfirmacao: booleano(v.usaConfirmacao, false),
    confirmados,
    talvez,
    recusaram,
  };
}

export interface PrevisaoPorStatus {
  confirmados: number;
  talvez: number;
  semResposta: number;
  recusaram: number;
}

export interface ComparecimentoResult {
  tipo: "comparecimento";
  evento: TipoEvento;
  convidados: number;
  /** Taxa efetiva (0–1) sobre o total de convidados. */
  taxa: number;
  estimativa: number;
  minimo: number;
  maximo: number;
  destaque: string;
  /** Faixa em uma frase: "entre 52 e 60 pessoas devem vir". */
  faixa: string;
  porStatus: PrevisaoPorStatus | null;
  calculadora: CalcTipoLista;
}

const limitar = (x: number) => Math.min(1, Math.max(0, x));

export function calcularComparecimento(input: ComparecimentoInput): ComparecimentoResult {
  const { convidados } = input;
  let estimativa: number;
  let minimo: number;
  let maximo: number;
  let porStatus: PrevisaoPorStatus | null = null;

  if (input.usaConfirmacao) {
    const semResposta = convidados - input.confirmados - input.talvez - input.recusaram;
    porStatus = {
      confirmados: input.confirmados,
      talvez: input.talvez,
      semResposta,
      recusaram: input.recusaram,
    };
    const soma = (k: "min" | "provavel" | "max") =>
      input.confirmados * TAXA_STATUS.confirmados[k] +
      input.talvez * TAXA_STATUS.talvez[k] +
      semResposta * TAXA_STATUS.semResposta[k];
    estimativa = Math.round(soma("provavel"));
    minimo = Math.floor(soma("min"));
    maximo = Math.ceil(soma("max"));
  } else {
    const taxa = limitar(TAXA_BASE[input.evento] + AJUSTE_ANTECEDENCIA[input.antecedencia]);
    estimativa = Math.round(convidados * taxa);
    minimo = Math.floor(convidados * limitar(taxa - MARGEM_SEM_CONFIRMACAO));
    maximo = Math.ceil(convidados * limitar(taxa + MARGEM_SEM_CONFIRMACAO));
  }

  // Nunca mais gente do que convidados, e a faixa sempre contém a estimativa.
  maximo = Math.min(convidados, Math.max(maximo, estimativa));
  minimo = Math.max(0, Math.min(minimo, estimativa));

  return {
    tipo: "comparecimento",
    evento: input.evento,
    convidados,
    taxa: convidados > 0 ? estimativa / convidados : 0,
    estimativa,
    minimo,
    maximo,
    destaque: `Cerca de ${formatInt(estimativa)} de ${formatInt(convidados)} convidados devem comparecer`,
    faixa:
      minimo === maximo
        ? `${formatInt(minimo)} ${minimo === 1 ? "pessoa deve" : "pessoas devem"} vir`
        : `entre ${formatInt(minimo)} e ${formatInt(maximo)} pessoas devem vir`,
    porStatus,
    calculadora: CALCULADORA_DO_EVENTO[input.evento],
  };
}
