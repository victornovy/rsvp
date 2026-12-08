import type { CalcItem, CalcResult, PublicoDividido } from "./types";
import { PRECOS } from "./precos";
import { pacotes, redistribuir } from "./arredondar";
import { formatInt, formatPeso, plural } from "./format";
import { booleano, flags, inteiro, registro } from "./normalizar";

// --- constantes (referências de mercado; ajuste aqui) ----------------------

/** Litros de cerveja por adulto que bebe, a cada 4 horas de festa. */
export const CERVEJA_L_POR_ADULTO_4H = 1.2;
export const CERVEJA_CALOR = 1.3;
export const LATA_ML = 350;
export const LATAS_POR_CAIXA = 12;
/** Uma garrafa de 1 L de destilado para cada tantos adultos que bebem. */
export const ADULTOS_POR_GARRAFA_DESTILADO = 10;
/** Refrigerante por pessoa que não bebe álcool (adultos e crianças). */
export const REFRIGERANTE_ML_POR_PESSOA = 600;
export const REFRIGERANTE_GARRAFA_ML = 2000;
export const SUCO_ML_POR_CRIANCA = 300;
export const SUCO_CAIXA_ML = 1000;
export const AGUA_ML_POR_PESSOA = 500;
export const AGUA_CALOR = 1.5;
export const AGUA_GARRAFA_ML = 1500;
/** Gelo: 1 kg para cada 2 pessoas. */
export const GELO_G_POR_PESSOA = 500;
export const GELO_CALOR = 1.5;
export const GELO_SACO_G = 5000;

export const HORAS_MIN = 1;
export const HORAS_MAX = 24;

export interface BebidasInput {
  adultosBebem: number;
  adultosNaoBebem: number;
  criancas: number;
  horas: number;
  calor: boolean;
  bebidas: {
    cerveja: boolean;
    refrigerante: boolean;
    agua: boolean;
    suco: boolean;
    destilado: boolean;
  };
}

export const BEBIDAS_PADRAO: BebidasInput["bebidas"] = {
  cerveja: true,
  refrigerante: true,
  agua: true,
  suco: true,
  destilado: false,
};

/** Parte dos adultos que bebe álcool quando ninguém informou (churrasco, casamento). */
export const FRACAO_ADULTOS_QUE_BEBEM = 0.7;

export function bebidasPadrao(pessoas = 30): BebidasInput {
  const criancas = 0;
  const adultosBebem = Math.round(pessoas * FRACAO_ADULTOS_QUE_BEBEM);
  return {
    adultosBebem,
    adultosNaoBebem: pessoas - adultosBebem - criancas,
    criancas,
    horas: 5,
    calor: false,
    bebidas: { ...BEBIDAS_PADRAO },
  };
}

export function normalizarBebidas(valor: unknown): BebidasInput {
  const v = registro(valor);
  return {
    adultosBebem: inteiro(v.adultosBebem, 0),
    adultosNaoBebem: inteiro(v.adultosNaoBebem, 0),
    criancas: inteiro(v.criancas, 0),
    horas: inteiro(v.horas, 5, HORAS_MIN, HORAS_MAX),
    calor: booleano(v.calor, false),
    bebidas: flags(v.bebidas, BEBIDAS_PADRAO),
  };
}

export function pessoasBebidas(input: BebidasInput): number {
  return input.adultosBebem + input.adultosNaoBebem + input.criancas;
}

/** Mesmo evento, com outro público (painel: recalcular para os confirmados). */
export function ajustarBebidas(
  input: BebidasInput,
  total: number,
  dividido?: PublicoDividido,
): BebidasInput {
  if (dividido) {
    const [bebem, naoBebem] = redistribuir(dividido.adultos, [
      input.adultosBebem,
      input.adultosNaoBebem,
    ]);
    return { ...input, adultosBebem: bebem, adultosNaoBebem: naoBebem, criancas: dividido.criancas };
  }
  const [bebem, naoBebem, criancas] = redistribuir(total, [
    input.adultosBebem,
    input.adultosNaoBebem,
    input.criancas,
  ]);
  return { ...input, adultosBebem: bebem, adultosNaoBebem: naoBebem, criancas };
}

/** Só os itens, para embutir em outras calculadoras (churrasco, casamento…). */
export function itensBebidas(input: BebidasInput): CalcItem[] {
  const { adultosBebem, adultosNaoBebem, criancas, horas, calor, bebidas } = input;
  const pessoas = pessoasBebidas(input);
  const itens: CalcItem[] = [];
  const categoria = "Bebidas";

  if (bebidas.cerveja && adultosBebem > 0) {
    const ml = CERVEJA_L_POR_ADULTO_4H * 1000 * adultosBebem * (horas / 4) * (calor ? CERVEJA_CALOR : 1);
    const latas = pacotes(ml, LATA_ML);
    const caixas = pacotes(latas, LATAS_POR_CAIXA);
    itens.push({
      id: "cerveja",
      categoria,
      nome: "Cerveja (lata 350 ml)",
      quantidade: ml,
      unidadeBase: "ml",
      compra: `${plural(caixas, "caixa", "caixas")} com ${LATAS_POR_CAIXA} latas (${formatInt(caixas * LATAS_POR_CAIXA)} latas)`,
      custoEstimado: caixas * LATAS_POR_CAIXA * PRECOS.cervejaLata350,
    });
  }

  if (bebidas.destilado && adultosBebem > 0) {
    const garrafas = pacotes(adultosBebem, ADULTOS_POR_GARRAFA_DESTILADO);
    itens.push({
      id: "destilado",
      categoria,
      nome: "Destilado (garrafa 1 L)",
      quantidade: garrafas * 1000,
      unidadeBase: "ml",
      compra: plural(garrafas, "garrafa de 1 L", "garrafas de 1 L"),
      custoEstimado: garrafas * PRECOS.destiladoGarrafa1L,
    });
  }

  const naoAlcool = adultosNaoBebem + criancas;
  if (bebidas.refrigerante && naoAlcool > 0) {
    const ml = REFRIGERANTE_ML_POR_PESSOA * naoAlcool;
    const garrafas = pacotes(ml, REFRIGERANTE_GARRAFA_ML);
    itens.push({
      id: "refrigerante",
      categoria,
      nome: "Refrigerante",
      quantidade: ml,
      unidadeBase: "ml",
      compra: plural(garrafas, "garrafa de 2 L", "garrafas de 2 L"),
      custoEstimado: garrafas * PRECOS.refrigeranteGarrafa2L,
    });
  }

  if (bebidas.suco && criancas > 0) {
    const ml = SUCO_ML_POR_CRIANCA * criancas;
    const caixas = pacotes(ml, SUCO_CAIXA_ML);
    itens.push({
      id: "suco",
      categoria,
      nome: "Suco",
      quantidade: ml,
      unidadeBase: "ml",
      compra: plural(caixas, "caixa de 1 L", "caixas de 1 L"),
      custoEstimado: caixas * PRECOS.sucoCaixa1L,
    });
  }

  if (bebidas.agua && pessoas > 0) {
    const ml = AGUA_ML_POR_PESSOA * pessoas * (calor ? AGUA_CALOR : 1);
    const garrafas = pacotes(ml, AGUA_GARRAFA_ML);
    itens.push({
      id: "agua",
      categoria,
      nome: "Água",
      quantidade: ml,
      unidadeBase: "ml",
      compra: plural(garrafas, "garrafa de 1,5 L", "garrafas de 1,5 L"),
      custoEstimado: garrafas * PRECOS.aguaGarrafa1500,
    });
  }

  if (itens.length > 0 && pessoas > 0) {
    const g = GELO_G_POR_PESSOA * pessoas * (calor ? GELO_CALOR : 1);
    const sacos = pacotes(g, GELO_SACO_G);
    itens.push({
      id: "gelo",
      categoria,
      nome: "Gelo",
      quantidade: g,
      unidadeBase: "g",
      compra: plural(sacos, "saco de 5 kg", "sacos de 5 kg"),
      custoEstimado: sacos * PRECOS.geloSaco5kg,
    });
  }

  return itens;
}

export function calcularBebidas(input: BebidasInput): CalcResult {
  const itens = itensBebidas(input);
  const pessoas = pessoasBebidas(input);
  const custoTotal = somaCustos(itens);
  return {
    tipo: "bebidas",
    pessoas,
    itens,
    custoTotal,
    custoPorPessoa: pessoas > 0 ? custoTotal / pessoas : 0,
    destaque: destaqueBebidas(itens, pessoas),
  };
}

function destaqueBebidas(itens: CalcItem[], pessoas: number): string {
  const cerveja = itens.find((i) => i.id === "cerveja");
  const gelo = itens.find((i) => i.id === "gelo");
  const refri = itens.find((i) => i.id === "refrigerante");
  const geloTexto = gelo ? `${formatPeso(pacotes(gelo.quantidade, GELO_SACO_G) * GELO_SACO_G)} de gelo` : null;
  if (cerveja) {
    const latas = pacotes(cerveja.quantidade, LATA_ML);
    return geloTexto
      ? `${formatInt(latas)} latas de cerveja e ${geloTexto}`
      : `${formatInt(latas)} latas de cerveja`;
  }
  if (refri && geloTexto) {
    return `${formatInt(pacotes(refri.quantidade, REFRIGERANTE_GARRAFA_ML))} garrafas de refrigerante e ${geloTexto}`;
  }
  if (geloTexto) return `${geloTexto} para ${formatInt(pessoas)} pessoas`;
  return `Bebidas para ${formatInt(pessoas)} pessoas`;
}

/** Reais com centavos exatos (evita 182,39999…). */
export function centavos(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Soma os custos dos itens, arredondando cada um para centavos (in place). */
export function somaCustos(itens: CalcItem[]): number {
  for (const item of itens) item.custoEstimado = centavos(item.custoEstimado);
  return centavos(itens.reduce((acc, item) => acc + item.custoEstimado, 0));
}
