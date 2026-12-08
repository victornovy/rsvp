import type { CalcItem, CalcResult, PublicoDividido } from "./types";
import { dividirProporcional } from "./arredondar";
import { formatInt, plural } from "./format";
import { booleano, inteiro, lista, registro } from "./normalizar";
import { itensBebidas, somaCustos, type BebidasInput } from "./bebidas";
import { itemBolo, itemDocinhos, itemSalgados } from "./buffet";

// --- constantes (referências de mercado; ajuste aqui) ----------------------

export const TAMANHOS = ["RN", "P", "M", "G", "XG"] as const;
export type Tamanho = (typeof TAMANHOS)[number];

/** Distribuição de referência dos pacotes por tamanho (%). */
export const DISTRIBUICAO: Record<Tamanho, number> = { RN: 10, P: 25, M: 35, G: 25, XG: 5 };

/** Comida do chá (todos os convidados contados como adultos). */
export const SALGADOS_POR_CONVIDADO = 10;
export const DOCES_POR_CONVIDADO = 4;
export const BOLO_G_POR_CONVIDADO = 100;
/** Parte dos convidados que bebe álcool no chá (cerveja). */
export const FRACAO_QUE_BEBE = 0.5;
export const HORAS_CHA = 4;

export interface ChaDeFraldasInput {
  convidados: number;
  /** Quantos levam fralda (padrão: todos). */
  levamFralda: number;
  /** Tamanhos que não devem ser pedidos (ex.: pular o RN). */
  evitar: Tamanho[];
  comida: boolean;
}

export function chaDeFraldasPadrao(convidados = 30): ChaDeFraldasInput {
  return { convidados, levamFralda: convidados, evitar: [], comida: true };
}

export function normalizarChaDeFraldas(valor: unknown): ChaDeFraldasInput {
  const v = registro(valor);
  const convidados = inteiro(v.convidados, 0);
  const evitar = lista(v.evitar, TAMANHOS);
  return {
    convidados,
    levamFralda: Math.min(convidados, inteiro(v.levamFralda, convidados)),
    // Evitar todos os tamanhos não faz sentido: volta para nenhum.
    evitar: evitar.length === TAMANHOS.length ? [] : evitar,
    comida: booleano(v.comida, true),
  };
}

export function pessoasChaDeFraldas(input: ChaDeFraldasInput): number {
  return input.convidados;
}

export function ajustarChaDeFraldas(
  input: ChaDeFraldasInput,
  total: number,
  _dividido?: PublicoDividido,
): ChaDeFraldasInput {
  const fracao = input.convidados > 0 ? input.levamFralda / input.convidados : 1;
  return { ...input, convidados: total, levamFralda: Math.min(total, Math.round(total * fracao)) };
}

/** Pacotes por tamanho, somando exatamente `levamFralda`. Tamanhos evitados saem e o resto é redistribuído. */
export function pacotesPorTamanho(input: ChaDeFraldasInput): Record<Tamanho, number> {
  const ativos = TAMANHOS.filter((t) => !input.evitar.includes(t));
  const partes = dividirProporcional(
    input.levamFralda,
    ativos.map((t) => DISTRIBUICAO[t]),
  );
  const saida: Record<Tamanho, number> = { RN: 0, P: 0, M: 0, G: 0, XG: 0 };
  ativos.forEach((t, i) => {
    saida[t] = partes[i];
  });
  return saida;
}

export interface FaixaDeNome {
  tamanho: Tamanho;
  /** Letra inicial do primeiro nome, inclusive: "A". */
  de: string;
  /** Até esta letra, inclusive: "F". */
  ate: string;
}

/**
 * Peso aproximado de cada inicial entre os primeiros nomes no Brasil (A, M e
 * J são muito mais comuns que U, X ou Y). Serve para repartir o alfabeto de
 * modo que cada faixa tenha mais ou menos a quantidade de gente esperada.
 */
export const PESO_INICIAL: Record<string, number> = {
  A: 10.5, B: 3, C: 7, D: 5, E: 6.5, F: 5, G: 4.5, H: 1.5, I: 2, J: 9, K: 1.5, L: 7.5, M: 11,
  N: 2.5, O: 1, P: 4, Q: 0.1, R: 6.5, S: 4, T: 3, U: 0.3, V: 4, W: 2, X: 0.1, Y: 0.5, Z: 0.5,
};
const ALFABETO = Object.keys(PESO_INICIAL);

/**
 * Lembrete do convite: qual tamanho cada convidado leva, pela inicial do
 * primeiro nome. O alfabeto é cortado em faixas contínuas cujo peso (pela
 * frequência das iniciais) acompanha a parte de cada tamanho. É aproximado,
 * mas evita que todo mundo leve o mesmo tamanho.
 */
export function faixasDeNome(input: ChaDeFraldasInput): FaixaDeNome[] {
  const porTamanho = pacotesPorTamanho(input);
  const ativos = TAMANHOS.filter((t) => porTamanho[t] > 0);
  if (ativos.length === 0) return [];
  const totalPacotes = ativos.reduce((acc, t) => acc + porTamanho[t], 0);
  const pesoTotal = ALFABETO.reduce((acc, l) => acc + PESO_INICIAL[l], 0);

  const faixas: FaixaDeNome[] = [];
  let inicio = 0;
  let acumulado = 0; // peso das letras já usadas
  let alvo = 0; // peso que as faixas até aqui deveriam somar
  ativos.forEach((tamanho, i) => {
    alvo += (porTamanho[tamanho] / totalPacotes) * pesoTotal;
    const restantes = ativos.length - i - 1;
    // Última letra possível deixando ao menos uma para cada faixa seguinte.
    const limite = ALFABETO.length - 1 - restantes;
    let fim = inicio;
    let peso = acumulado + PESO_INICIAL[ALFABETO[fim]];
    if (restantes === 0) {
      fim = ALFABETO.length - 1;
    } else {
      while (fim < limite) {
        const proximo = peso + PESO_INICIAL[ALFABETO[fim + 1]];
        if (Math.abs(proximo - alvo) >= Math.abs(peso - alvo)) break;
        fim += 1;
        peso = proximo;
      }
    }
    acumulado = ALFABETO.slice(0, fim + 1).reduce((acc, l) => acc + PESO_INICIAL[l], 0);
    faixas.push({ tamanho, de: ALFABETO[inicio], ate: ALFABETO[fim] });
    inicio = fim + 1;
  });
  return faixas;
}

/** Texto pronto para colar no convite. */
export function textoLembrete(input: ChaDeFraldasInput): string {
  const faixas = faixasDeNome(input);
  if (faixas.length === 0) return "";
  const linhas = faixas.map((f) =>
    f.de === f.ate
      ? `• Nomes com ${f.de}: fralda tamanho ${f.tamanho} + mimo`
      : `• Nomes de ${f.de} a ${f.ate}: fralda tamanho ${f.tamanho} + mimo`,
  );
  return ["Para ajudar o enxoval, cada convidado leva um pacote de fralda pela inicial do nome:", ...linhas].join("\n");
}

export function bebidasDoCha(input: ChaDeFraldasInput): BebidasInput {
  const adultosBebem = Math.round(input.convidados * FRACAO_QUE_BEBE);
  return {
    adultosBebem,
    adultosNaoBebem: input.convidados - adultosBebem,
    criancas: 0,
    horas: HORAS_CHA,
    calor: false,
    bebidas: { cerveja: true, refrigerante: true, agua: true, suco: false, destilado: false },
  };
}

export function calcularChaDeFraldas(input: ChaDeFraldasInput): CalcResult {
  const pessoas = input.convidados;
  const itens: CalcItem[] = [];
  const porTamanho = pacotesPorTamanho(input);

  for (const tamanho of TAMANHOS) {
    const n = porTamanho[tamanho];
    if (n <= 0) continue;
    itens.push({
      id: `fralda-${tamanho.toLowerCase()}`,
      categoria: "Fraldas (presente dos convidados)",
      nome: `Fralda tamanho ${tamanho}`,
      quantidade: n,
      unidadeBase: "un",
      compra: plural(n, "pacote", "pacotes"),
      custoEstimado: 0,
      nota: "trazido pelos convidados",
    });
  }

  if (input.comida && pessoas > 0) {
    const push = (item: CalcItem | null) => {
      if (item) itens.push(item);
    };
    push(itemSalgados(pessoas * SALGADOS_POR_CONVIDADO));
    push(itemDocinhos(pessoas * DOCES_POR_CONVIDADO));
    push(itemBolo(pessoas * BOLO_G_POR_CONVIDADO));
    itens.push(...itensBebidas(bebidasDoCha(input)));
  }

  const custoTotal = somaCustos(itens);
  return {
    tipo: "cha-de-fraldas",
    pessoas,
    itens,
    custoTotal,
    custoPorPessoa: pessoas > 0 ? custoTotal / pessoas : 0,
    destaque: destaqueFraldas(porTamanho, pessoas),
  };
}

function destaqueFraldas(porTamanho: Record<Tamanho, number>, pessoas: number): string {
  const top = TAMANHOS.filter((t) => porTamanho[t] > 0)
    .sort((a, b) => porTamanho[b] - porTamanho[a] || TAMANHOS.indexOf(a) - TAMANHOS.indexOf(b))
    .slice(0, 3);
  if (top.length === 0) return `Chá de fraldas para ${formatInt(pessoas)} convidados`;
  const [primeiro, ...resto] = top;
  const partes = [
    `${plural(porTamanho[primeiro], "pacote", "pacotes")} de ${primeiro}`,
    ...resto.map((t) => `${formatInt(porTamanho[t])} de ${t}`),
  ];
  if (partes.length === 1) return partes[0];
  return `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
}
