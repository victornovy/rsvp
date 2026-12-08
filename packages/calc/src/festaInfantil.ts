import type { CalcItem, CalcResult, PublicoDividido } from "./types";
import { PRECOS } from "./precos";
import { pacotes, redistribuir } from "./arredondar";
import { formatInt, plural } from "./format";
import { flags, inteiro, opcao, registro } from "./normalizar";
import { somaCustos } from "./bebidas";
import { itemBolo, itemDocinhos, itemSalgados, itensDescartaveis, unidadesCompradas } from "./buffet";

// --- constantes (referências de mercado; ajuste aqui) ----------------------

export const SALGADOS_POR = { adulto: 12, crianca: 8 } as const;
/** Festa de 5 horas ou mais: mais salgados. */
export const SALGADOS_MULT_5H = 1.15;
export const DOCES_POR = { adulto: 4, crianca: 6 } as const;
export const FESTA_BOLO_G_POR_PESSOA = 100;
export const FESTA_REFRIGERANTE_ML_POR_PESSOA = 600;
export const FESTA_AGUA_ML_POR_PESSOA = 300;
export const FESTA_SUCO_ML_POR_CRIANCA = 300;
/** Em casa: um pacote de sacos de lixo (10 un) para cada tantas pessoas. */
export const PESSOAS_POR_PACOTE_LIXO = 30;

export const DURACOES_FESTA = ["3h", "4h", "5h"] as const;
export const LOCAIS = ["casa", "salao"] as const;
export type DuracaoFesta = (typeof DURACOES_FESTA)[number];
export type Local = (typeof LOCAIS)[number];

export interface FestaInfantilInput {
  adultos: number;
  criancas: number;
  duracao: DuracaoFesta;
  local: Local;
  itens: { salgados: boolean; doces: boolean; bolo: boolean; bebidas: boolean; descartaveis: boolean };
}

const ITENS_PADRAO: FestaInfantilInput["itens"] = {
  salgados: true,
  doces: true,
  bolo: true,
  bebidas: true,
  descartaveis: true,
};

/** N convidados: 60% adultos, 40% crianças (proporção comum em festa de criança). */
export function festaInfantilPadrao(convidados = 40): FestaInfantilInput {
  const criancas = Math.round(convidados * 0.4);
  return {
    adultos: convidados - criancas,
    criancas,
    duracao: "4h",
    local: "salao",
    itens: { ...ITENS_PADRAO },
  };
}

export function normalizarFestaInfantil(valor: unknown): FestaInfantilInput {
  const v = registro(valor);
  return {
    adultos: inteiro(v.adultos, 0),
    criancas: inteiro(v.criancas, 0),
    duracao: opcao(v.duracao, DURACOES_FESTA, "4h"),
    local: opcao(v.local, LOCAIS, "salao"),
    itens: flags(v.itens, ITENS_PADRAO),
  };
}

export function pessoasFestaInfantil(input: FestaInfantilInput): number {
  return input.adultos + input.criancas;
}

export function ajustarFestaInfantil(
  input: FestaInfantilInput,
  total: number,
  dividido?: PublicoDividido,
): FestaInfantilInput {
  if (dividido) return { ...input, adultos: dividido.adultos, criancas: dividido.criancas };
  const [adultos, criancas] = redistribuir(total, [input.adultos, input.criancas]);
  return { ...input, adultos, criancas };
}

export function salgadosFestaInfantil(input: FestaInfantilInput): number {
  const base = input.adultos * SALGADOS_POR.adulto + input.criancas * SALGADOS_POR.crianca;
  return Math.ceil(base * (input.duracao === "5h" ? SALGADOS_MULT_5H : 1) - 1e-9);
}

export function calcularFestaInfantil(input: FestaInfantilInput): CalcResult {
  const pessoas = pessoasFestaInfantil(input);
  const itens: CalcItem[] = [];
  const salgados = input.itens.salgados ? salgadosFestaInfantil(input) : 0;
  const doces = input.itens.doces ? input.adultos * DOCES_POR.adulto + input.criancas * DOCES_POR.crianca : 0;

  const push = (item: CalcItem | null) => {
    if (item) itens.push(item);
  };
  push(itemSalgados(salgados));
  push(itemDocinhos(doces));
  if (input.itens.bolo) push(itemBolo(pessoas * FESTA_BOLO_G_POR_PESSOA));

  if (input.itens.bebidas && pessoas > 0) {
    const refri = pessoas * FESTA_REFRIGERANTE_ML_POR_PESSOA;
    const garrafas = pacotes(refri, 2000);
    itens.push({
      id: "refrigerante",
      categoria: "Bebidas",
      nome: "Refrigerante",
      quantidade: refri,
      unidadeBase: "ml",
      compra: plural(garrafas, "garrafa de 2 L", "garrafas de 2 L"),
      custoEstimado: garrafas * PRECOS.refrigeranteGarrafa2L,
    });
    const agua = pessoas * FESTA_AGUA_ML_POR_PESSOA;
    const garrafasAgua = pacotes(agua, 1500);
    itens.push({
      id: "agua",
      categoria: "Bebidas",
      nome: "Água",
      quantidade: agua,
      unidadeBase: "ml",
      compra: plural(garrafasAgua, "garrafa de 1,5 L", "garrafas de 1,5 L"),
      custoEstimado: garrafasAgua * PRECOS.aguaGarrafa1500,
    });
    if (input.criancas > 0) {
      const suco = input.criancas * FESTA_SUCO_ML_POR_CRIANCA;
      const caixas = pacotes(suco, 1000);
      itens.push({
        id: "suco",
        categoria: "Bebidas",
        nome: "Suco",
        quantidade: suco,
        unidadeBase: "ml",
        compra: plural(caixas, "caixa de 1 L", "caixas de 1 L"),
        custoEstimado: caixas * PRECOS.sucoCaixa1L,
      });
    }
  }

  if (input.itens.descartaveis) {
    itens.push(...itensDescartaveis(pessoas));
    if (input.local === "casa" && pessoas > 0) {
      const pct = pacotes(pessoas, PESSOAS_POR_PACOTE_LIXO);
      itens.push({
        id: "sacos-de-lixo",
        categoria: "Descartáveis",
        nome: "Sacos de lixo (100 L)",
        quantidade: pct * 10,
        unidadeBase: "un",
        compra: plural(pct, "pacote com 10", "pacotes com 10"),
        custoEstimado: pct * PRECOS.sacoDeLixoPacote10,
      });
    }
  }

  const custoTotal = somaCustos(itens);
  return {
    tipo: "festa-infantil",
    pessoas,
    itens,
    custoTotal,
    custoPorPessoa: pessoas > 0 ? custoTotal / pessoas : 0,
    destaque: destaqueBuffet(unidadesCompradas(salgados), unidadesCompradas(doces), pessoas),
  };
}

/** "{X} salgados e {Y} docinhos para {N} convidados" (com fallbacks). */
export function destaqueBuffet(salgados: number, doces: number, pessoas: number): string {
  const para = `para ${formatInt(pessoas)} ${pessoas === 1 ? "convidado" : "convidados"}`;
  if (salgados > 0 && doces > 0) return `${formatInt(salgados)} salgados e ${formatInt(doces)} docinhos ${para}`;
  if (salgados > 0) return `${formatInt(salgados)} salgados ${para}`;
  if (doces > 0) return `${formatInt(doces)} docinhos ${para}`;
  return `Lista de compras ${para}`;
}
