import {
  ADULTOS_POR_ESPUMANTE,
  ADULTOS_POR_GARRAFA_DESTILADO,
  AGUA_ML_POR_PESSOA,
  BEM_CASADOS_POR_CONVIDADO,
  CARNE_G,
  CASAMENTO_BOLO_G_POR_PESSOA,
  CASAMENTO_DOCINHOS_POR_PESSOA,
  CERVEJA_L_POR_ADULTO_4H,
  COQUETEL_SALGADOS,
  DISTRIBUICAO,
  DOCES_POR,
  FESTA_BOLO_G_POR_PESSOA,
  FRACAO_ADULTOS_QUE_BEBEM,
  GELO_G_POR_PESSOA,
  JANTAR_G,
  JANTAR_SALGADOS_POR_PESSOA,
  MULT_DURACAO,
  MULT_PERFIL,
  NOME_CALC,
  CAMINHO_CALC,
  PESO_CARNE,
  REFRIGERANTE_ML_POR_PESSOA,
  SALGADOS_MULT_5H,
  SALGADOS_POR,
  SALGADOS_POR_CONVIDADO,
  TAXA_BASE,
  TAXA_STATUS,
  estadoPadrao,
  formatBRLInteiro,
  formatDecimal,
  formatInt,
  type CalcEstado,
  type CalcItem,
  type CalcResult,
  type CalcTipo,
  type ComparecimentoResult,
} from "@rsvp/calc";
import { SEO_TITLE_MAX } from "./blog";

/**
 * Conteúdo das páginas de calculadora: títulos, introdução, "como
 * calculamos" e perguntas frequentes. Escrito uma vez por calculadora e
 * montado com os números do cálculo — nada de texto gerado em massa.
 * As premissas citadas vêm das constantes de @rsvp/calc, para o texto nunca
 * divergir da conta.
 */

export interface Pergunta {
  pergunta: string;
  resposta: string;
}

export interface Variacao {
  rotulo: string;
  estado: CalcEstado;
}

export interface PaginaCalc {
  tipo: CalcTipo;
  caminho: string;
  nome: string;
  /** Como o número aparece na URL pré-calculada: para-20-pessoas / para-30-convidados. */
  unidade: "pessoas" | "convidados";
  /** Números com página pré-calculada (SEO programático com moderação). */
  ns: number[];
  /** Público da página interativa. */
  nPadrao: number;
  /** `<title>` (até SEO_TITLE_MAX; o layout soma a marca). */
  seoTitle(n?: number): string;
  h1(n?: number): string;
  /** Resumo curto (hub e cartões). */
  resumo: string;
  /** 1º parágrafo: a resposta direta. */
  introducao(resultado: CalcResult | ComparecimentoResult, n?: number): string;
  descricao(resultado: CalcResult | ComparecimentoResult, n?: number): string;
  comoCalculamos: string[];
  faq(n?: number): Pergunta[];
  variacoes?(n: number): Variacao[];
  /** Calculadoras irmãs, linkadas no fim da página. */
  irmas: CalcTipo[];
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const item = (r: CalcResult, id: string): CalcItem | undefined => r.itens.find((i) => i.id === id);
const custo = (r: CalcResult) =>
  r.custoTotal > 0
    ? ` O custo estimado é de ${formatBRLInteiro(r.custoTotal)}, cerca de ${formatBRLInteiro(r.custoPorPessoa)} por pessoa.`
    : "";

/** Frase "X, Y e Z" a partir de partes opcionais. */
function juntar(partes: Array<string | null | undefined>): string {
  const ok = partes.filter((p): p is string => Boolean(p));
  if (ok.length <= 1) return ok[0] ?? "";
  return `${ok.slice(0, -1).join(", ")} e ${ok[ok.length - 1]}`;
}

const compraDe = (r: CalcResult, id: string, sufixo: string) => {
  const i = item(r, id);
  return i ? `${i.compra} ${sufixo}`.trim() : null;
};

export const PAGINAS: Record<CalcTipo, PaginaCalc> = {
  churrasco: {
    tipo: "churrasco",
    caminho: CAMINHO_CALC.churrasco,
    nome: NOME_CALC.churrasco,
    unidade: "pessoas",
    ns: [10, 15, 20, 25, 30, 40, 50, 60, 80, 100],
    nPadrao: 20,
    seoTitle: (n) => (n ? `Carne para churrasco de ${n} pessoas` : "Calculadora de churrasco por pessoa"),
    h1: (n) =>
      n ? `Quanto de carne para churrasco de ${n} pessoas?` : "Quanto de carne por pessoa no churrasco?",
    resumo: "Carne, carvão, acompanhamentos e bebida pelo número de homens, mulheres e crianças.",
    introducao: (res, n) => {
      const r = res as CalcResult;
      const quem = n ? `Para um churrasco de ${n} pessoas (metade homens, metade mulheres, até 4 horas)` : `Para ${r.pessoas} pessoas`;
      return `${quem}, compre ${r.destaque.split(" para ")[0]}: ${juntar([
        compraDe(r, "carvao", "de carvão"),
        item(r, "cerveja") ? `${item(r, "cerveja")!.compra.replace(/ com 12 latas/, " de cerveja")}` : null,
        compraDe(r, "gelo", "de gelo"),
      ])}.${custo(r)} A conta usa ${CARNE_G.homem} g por homem, ${CARNE_G.mulher} g por mulher e ${CARNE_G.crianca} g por criança — ajuste abaixo.`;
    },
    descricao: (res, n) => {
      const r = res as CalcResult;
      const carne = r.destaque.split(" para ")[0];
      return `${n ? `Para ${n} pessoas: ` : ""}${carne}, carvão, pão de alho e bebidas, com lista de compras e custo estimado. Calculadora de churrasco grátis.`;
    },
    comoCalculamos: [
      `Carne por pessoa (somando todos os tipos): ${CARNE_G.homem} g por homem, ${CARNE_G.mulher} g por mulher e ${CARNE_G.crianca} g por criança de 5 a 12 anos.`,
      `Churrasco de mais de 4 horas: +${pct(MULT_DURACAO.mais4h - 1)} de carne. Turma que come pouco: −${pct(1 - MULT_PERFIL.pouco)}; que come muito: +${pct(MULT_PERFIL.muito - 1)}.`,
      `A carne é dividida entre os tipos marcados na proporção bovina ${PESO_CARNE.bovina}, linguiça ${PESO_CARNE.linguica}, frango ${PESO_CARNE.frango} e suína ${PESO_CARNE.suina}, e cada uma é arredondada para cima em meio quilo.`,
      "Carvão: 1 kg por quilo de carne, na combinação de sacos de 3 e 5 kg que sai mais barata. Sal grosso: 50 g por quilo de carne.",
      `Bebidas: ${pct(FRACAO_ADULTOS_QUE_BEBEM)} dos adultos tomam cerveja, ${formatDecimal(CERVEJA_L_POR_ADULTO_4H)} L cada a cada 4 horas; quem não bebe álcool toma refrigerante. Gelo: 1 kg para cada 2 pessoas.`,
      "Os preços são médias de varejo para dar uma ordem de grandeza — açougue, atacado e promoção mudam bastante o total.",
    ],
    faq: (n) => [
      {
        pergunta: "Quanto de carne por pessoa no churrasco?",
        resposta: `A referência é ${CARNE_G.homem} g por homem, ${CARNE_G.mulher} g por mulher e ${CARNE_G.crianca} g por criança, somando todas as carnes. Se o churrasco passa de 4 horas ou a turma come bem, aumente 20%.`,
      },
      {
        pergunta: n ? `Quanto de carvão para churrasco de ${n} pessoas?` : "Quanto de carvão comprar?",
        resposta:
          "Conte 1 kg de carvão para cada quilo de carne. Sacos de 5 kg costumam sair mais em conta por quilo; um saco de 3 kg ajuda a completar sem sobrar muito.",
      },
      {
        pergunta: "Quais carnes comprar e em que proporção?",
        resposta:
          "Uma divisão que agrada quase todo mundo: metade de carne bovina (picanha, fraldinha, maminha), um quinto de linguiça e o resto entre frango e carne suína. Desmarque o que não vai servir e a calculadora redistribui.",
      },
      {
        pergunta: "Criança conta como meia pessoa?",
        resposta: `Para a carne, praticamente: a conta usa ${CARNE_G.crianca} g por criança de 5 a 12 anos. Crianças menores costumam comer pouco e podem ficar de fora.`,
      },
      {
        pergunta: "E se vier menos gente do que eu convidei?",
        resposta:
          "Em churrasco é comum faltar um terço dos convidados. Peça confirmação de presença antes de ir ao açougue e calcule para quem confirmou — é o jeito mais fácil de não sobrar carne.",
      },
    ],
    variacoes: (n) => {
      const base = estadoPadrao("churrasco", n);
      const comCriancas = Math.max(1, Math.round(n * 0.2));
      const adultos = n - comCriancas;
      return [
        { rotulo: "Turma que come pouco", estado: { ...base, input: { ...base.input, perfil: "pouco" } } },
        { rotulo: "Turma que come muito", estado: { ...base, input: { ...base.input, perfil: "muito" } } },
        { rotulo: "Mais de 4 horas", estado: { ...base, input: { ...base.input, duracao: "mais4h" } } },
        {
          rotulo: `Com ${comCriancas} ${comCriancas === 1 ? "criança" : "crianças"}`,
          estado: {
            ...base,
            input: { ...base.input, homens: Math.ceil(adultos / 2), mulheres: Math.floor(adultos / 2), criancas: comCriancas },
          },
        },
        { rotulo: "Só homens", estado: { ...base, input: { ...base.input, homens: n, mulheres: 0 } } },
      ];
    },
    irmas: ["bebidas", "comparecimento", "festa-infantil"],
  },

  "festa-infantil": {
    tipo: "festa-infantil",
    caminho: CAMINHO_CALC["festa-infantil"],
    nome: NOME_CALC["festa-infantil"],
    unidade: "convidados",
    ns: [20, 30, 40, 50, 60, 80, 100],
    nPadrao: 40,
    seoTitle: (n) => (n ? `Festa infantil para ${n} convidados` : "Calculadora de festa infantil"),
    h1: (n) =>
      n
        ? `Quantos salgados e docinhos para festa infantil de ${n} convidados?`
        : "Quantos salgados e docinhos por pessoa na festa infantil?",
    resumo: "Salgados, docinhos, bolo, bebidas e descartáveis para adultos e crianças.",
    introducao: (res, n) => {
      const r = res as CalcResult;
      const quem = n
        ? `Para uma festa infantil de ${n} convidados (${Math.round(n * 0.6)} adultos e ${n - Math.round(n * 0.6)} crianças, 4 horas)`
        : `Para ${r.pessoas} convidados`;
      return `${quem}, encomende ${juntar([
        compraDe(r, "salgados", "de salgados"),
        compraDe(r, "docinhos", "de docinhos"),
        item(r, "bolo")?.compra ?? null,
      ])}.${custo(r)} Adultos comem mais salgado; crianças, mais doce — ajuste o público abaixo.`;
    },
    descricao: (res) => {
      const r = res as CalcResult;
      return `${r.destaque}: bolo, refrigerante, suco e descartáveis com lista de compras e custo estimado. Calculadora grátis de festa infantil.`;
    },
    comoCalculamos: [
      `Salgados: ${SALGADOS_POR.adulto} por adulto e ${SALGADOS_POR.crianca} por criança; festa de 5 horas ou mais, +${pct(SALGADOS_MULT_5H - 1)}.`,
      `Docinhos: ${DOCES_POR.adulto} por adulto e ${DOCES_POR.crianca} por criança. Salgados e doces são arredondados para cima em meio cento, como as encomendas funcionam.`,
      `Bolo: ${FESTA_BOLO_G_POR_PESSOA} g por pessoa, arredondado em meio quilo.`,
      "Bebidas: 600 ml de refrigerante e 300 ml de água por pessoa, mais 300 ml de suco por criança.",
      "Descartáveis por pessoa: 3 copos, 2 pratinhos, 5 guardanapos e 2 garfinhos, em pacotes de 50 ou 100. Festa em casa inclui sacos de lixo.",
    ],
    faq: (n) => [
      {
        pergunta: "Quantos salgados por pessoa numa festa infantil?",
        resposta: `Conte ${SALGADOS_POR.adulto} salgados por adulto e ${SALGADOS_POR.crianca} por criança. Se a festa tiver 5 horas ou mais, ou cair na hora do almoço ou jantar, aumente uns 15%.`,
      },
      {
        pergunta: "Quantos docinhos por convidado?",
        resposta: `${DOCES_POR.crianca} por criança e ${DOCES_POR.adulto} por adulto. Se houver mesa de doces finos ou lembrancinha comestível, dá para reduzir um pouco.`,
      },
      {
        pergunta: n ? `Quantos kg de bolo para ${n} pessoas?` : "Quantos quilos de bolo encomendar?",
        resposta: n
          ? `Cerca de ${formatDecimal(Math.ceil((n * FESTA_BOLO_G_POR_PESSOA) / 500) / 2)} kg — a referência é ${FESTA_BOLO_G_POR_PESSOA} g por pessoa, uma fatia generosa.`
          : `${FESTA_BOLO_G_POR_PESSOA} g por pessoa, ou seja, 1 kg para cada 10 convidados.`,
      },
      {
        pergunta: "Como encomendar salgados em centos?",
        resposta:
          "Os buffets vendem por cento (100 unidades), e muitos aceitam meio cento. A calculadora já arredonda para cima nessa medida — “2 centos e meio” são 250 salgados.",
      },
      {
        pergunta: "Quantas crianças realmente vêm?",
        resposta:
          "Festa infantil costuma ter cerca de 80% de comparecimento, mas irmãos e primos que não estavam na conta aparecem. Peça confirmação com o número de crianças de cada família.",
      },
    ],
    variacoes: (n) => {
      const base = estadoPadrao("festa-infantil", n);
      const metade = Math.round(n / 2);
      return [
        { rotulo: "Festa de 5 horas ou mais", estado: { ...base, input: { ...base.input, duracao: "5h" } } },
        { rotulo: "Metade crianças", estado: { ...base, input: { ...base.input, adultos: n - metade, criancas: metade } } },
        { rotulo: "Só adultos", estado: { ...base, input: { ...base.input, adultos: n, criancas: 0 } } },
        { rotulo: "Festa em casa", estado: { ...base, input: { ...base.input, local: "casa" } } },
      ];
    },
    irmas: ["comparecimento", "bebidas", "cha-de-fraldas"],
  },

  bebidas: {
    tipo: "bebidas",
    caminho: CAMINHO_CALC.bebidas,
    nome: NOME_CALC.bebidas,
    unidade: "pessoas",
    ns: [20, 30, 50, 80, 100],
    nPadrao: 30,
    seoTitle: (n) => (n ? `Bebida para festa de ${n} pessoas` : "Calculadora de bebidas para festa"),
    h1: (n) =>
      n ? `Quanta bebida comprar para festa de ${n} pessoas?` : "Quanta bebida comprar para a festa?",
    resumo: "Cerveja, refrigerante, água, suco, destilado e gelo pela duração e pelo calor.",
    introducao: (res, n) => {
      const r = res as CalcResult;
      const quem = n
        ? `Para uma festa de ${n} pessoas (${Math.round(n * FRACAO_ADULTOS_QUE_BEBEM)} bebem álcool, 5 horas)`
        : `Para ${r.pessoas} pessoas`;
      return `${quem}, compre ${juntar([
        compraDe(r, "cerveja", "de cerveja"),
        compraDe(r, "refrigerante", "de refrigerante"),
        compraDe(r, "agua", "de água"),
        compraDe(r, "gelo", "de gelo"),
      ])}.${custo(r)} Em dia quente, aumente cerveja, água e gelo — a calculadora faz isso sozinha.`;
    },
    descricao: (res, n) => {
      const r = res as CalcResult;
      return `${n ? `Para ${n} pessoas: ` : ""}${r.destaque}, além de refrigerante e água. Calcule pela duração da festa e pelo calor, com custo estimado.`;
    },
    comoCalculamos: [
      `Cerveja: ${formatDecimal(CERVEJA_L_POR_ADULTO_4H)} L por adulto que bebe a cada 4 horas de festa (proporcional à duração), em latas de 350 ml e caixas de 12. Dia quente: +30%.`,
      `Destilado (se marcado): 1 garrafa de 1 L para cada ${ADULTOS_POR_GARRAFA_DESTILADO} adultos que bebem.`,
      `Refrigerante: ${REFRIGERANTE_ML_POR_PESSOA} ml por pessoa que não bebe álcool, em garrafas de 2 L. Suco: 300 ml por criança.`,
      `Água: ${AGUA_ML_POR_PESSOA} ml por pessoa (+50% no calor). Gelo: ${formatDecimal((GELO_G_POR_PESSOA * 2) / 1000)} kg para cada 2 pessoas (+50% no calor), em sacos de 5 kg.`,
    ],
    faq: (n) => [
      {
        pergunta: "Quantas latas de cerveja por pessoa?",
        resposta: `Para uma festa de 4 horas, conte cerca de ${Math.ceil((CERVEJA_L_POR_ADULTO_4H * 1000) / 350)} latas de 350 ml por adulto que bebe. Em dia quente ou festa longa, aumente na mesma proporção.`,
      },
      {
        pergunta: n ? `Quanto gelo para festa de ${n} pessoas?` : "Quanto gelo comprar para a festa?",
        resposta: n
          ? `Cerca de ${formatInt(Math.ceil((n * GELO_G_POR_PESSOA) / 5000) * 5)} kg, ou mais se fizer calor. Gelo para gelar a bebida e gelo para o copo são compras diferentes: se as bebidas já chegarem geladas, dá para reduzir.`
          : "1 kg para cada 2 pessoas, ou 50% a mais em dia quente. Se as bebidas chegarem geladas, dá para reduzir.",
      },
      {
        pergunta: "Cerveja ou destilado?",
        resposta:
          "A cerveja é a base da conta. Destilado entra como extra — uma garrafa de 1 L para cada 10 adultos que bebem costuma bastar para drinks e caipirinha.",
      },
      {
        pergunta: "Quem não bebe álcool bebe o quê?",
        resposta: `Conte ${REFRIGERANTE_ML_POR_PESSOA} ml de refrigerante para cada adulto que não bebe e para cada criança, além de água para todo mundo.`,
      },
    ],
    variacoes: (n) => {
      const base = estadoPadrao("bebidas", n);
      return [
        { rotulo: "Dia quente", estado: { ...base, input: { ...base.input, calor: true } } },
        { rotulo: "Festa de 8 horas", estado: { ...base, input: { ...base.input, horas: 8 } } },
        { rotulo: "Com destilado", estado: { ...base, input: { ...base.input, bebidas: { ...base.input.bebidas, destilado: true } } } },
        {
          rotulo: "Todo mundo bebe",
          estado: { ...base, input: { ...base.input, adultosBebem: n, adultosNaoBebem: 0 } },
        },
      ];
    },
    irmas: ["churrasco", "casamento", "comparecimento"],
  },

  comparecimento: {
    tipo: "comparecimento",
    caminho: CAMINHO_CALC.comparecimento,
    nome: NOME_CALC.comparecimento,
    unidade: "convidados",
    ns: [],
    nPadrao: 80,
    seoTitle: () => "Quantos convidados vão? Calculadora",
    h1: () => "Quantos convidados realmente vão à festa?",
    resumo: "Estime quantas pessoas devem aparecer pelo tipo de evento e pela antecedência do convite.",
    introducao: (res) => {
      const r = res as ComparecimentoResult;
      return `De ${formatInt(r.convidados)} convidados para um casamento avisado com 2 a 4 semanas de antecedência, ${r.faixa} — cerca de ${pct(r.taxa)}. Cada tipo de evento tem uma taxa diferente, e quem pede confirmação de presença troca a estimativa por números de verdade.`;
    },
    descricao: () =>
      "Calcule quantas pessoas devem comparecer ao seu evento: taxas por tipo (casamento, aniversário, festa infantil, churrasco) e previsão com confirmação de presença.",
    comoCalculamos: [
      `Taxas de referência sem confirmação de presença: formatura ${pct(TAXA_BASE.formatura)}, casamento e festa infantil ${pct(TAXA_BASE.casamento)}, chá de bebê ${pct(TAXA_BASE.cha)}, aniversário de adulto e evento corporativo ${pct(TAXA_BASE.aniversario)}, churrasco ${pct(TAXA_BASE.churrasco)}.`,
      "Convite com menos de 2 semanas de antecedência: −10 pontos (agenda cheia). Com mais de 4 semanas: −5 pontos (o convite é esquecido).",
      "A faixa mostrada é a taxa com 5 pontos para cima e para baixo.",
      `Com confirmação de presença, a conta vai por status: cerca de ${pct(TAXA_STATUS.confirmados.provavel)} de quem confirmou aparece, ${pct(TAXA_STATUS.talvez.provavel)} de quem disse “talvez” e ${pct(TAXA_STATUS.semResposta.provavel)} de quem não respondeu. Quem recusou não entra.`,
      "São médias de mercado: família grande, cidade do evento e dia da semana mudam bastante o resultado.",
    ],
    faq: () => [
      {
        pergunta: "Qual a porcentagem de convidados que costuma faltar?",
        resposta:
          "Depende do evento: em casamento e festa infantil, cerca de 20% não vão; em churrasco, um terço. Formatura é onde menos gente falta.",
      },
      {
        pergunta: "Devo comprar comida para todos os convidados?",
        resposta:
          "Não precisa. Compre para a estimativa de comparecimento, com uma folga pequena — ou, melhor, para o número de confirmados alguns dias antes.",
      },
      {
        pergunta: "Com quanta antecedência mandar o convite?",
        resposta:
          "Entre 2 e 4 semanas funciona para a maioria dos eventos. Casamento e formatura pedem um aviso antes (“save the date”) e o convite formal nessa janela.",
      },
      {
        pergunta: "Como reduzir as faltas?",
        resposta:
          "Peça confirmação com prazo, mande um lembrete na semana do evento e facilite a resposta — um link que a pessoa responde em segundos funciona melhor que pedir para ligar.",
      },
    ],
    irmas: ["churrasco", "festa-infantil", "casamento"],
  },

  casamento: {
    tipo: "casamento",
    caminho: CAMINHO_CALC.casamento,
    nome: NOME_CALC.casamento,
    unidade: "convidados",
    ns: [50, 80, 100, 150, 200],
    nPadrao: 100,
    seoTitle: (n) => (n ? `Buffet de casamento para ${n} convidados` : "Calculadora de buffet de casamento"),
    h1: (n) =>
      n
        ? `Quantos salgados e docinhos para casamento de ${n} convidados?`
        : "Quantos salgados e docinhos por convidado no casamento?",
    resumo: "Salgados, docinhos, bem-casados, bolo, jantar e bebidas, para coquetel ou jantar.",
    introducao: (res, n) => {
      const r = res as CalcResult;
      const quem = n ? `Para um casamento de ${n} convidados em formato coquetel (5 horas)` : `Para ${r.pessoas} convidados`;
      return `${quem}, encomende ${juntar([
        compraDe(r, "salgados", "de salgados"),
        compraDe(r, "docinhos", "de docinhos"),
        item(r, "bem-casados") ? `${item(r, "bem-casados")!.compra} de bem-casados` : null,
        item(r, "bolo")?.compra ?? null,
      ])}.${custo(r)} No jantar, os salgados viram entrada e entra o prato principal.`;
    },
    descricao: (res) => {
      const r = res as CalcResult;
      return `${r.destaque}, além de bem-casados, bolo, espumante e bebidas. Coquetel ou jantar, com lista de compras e custo estimado.`;
    },
    comoCalculamos: [
      `Coquetel volante: ${COQUETEL_SALGADOS.adulto} salgados por adulto e ${COQUETEL_SALGADOS.crianca} por criança — os salgados são a refeição.`,
      `Jantar: ${JANTAR_SALGADOS_POR_PESSOA} salgados de entrada por pessoa e, por adulto, ${JANTAR_G.proteina} g de prato principal, ${JANTAR_G.acompanhamentos} g de acompanhamentos e ${JANTAR_G.salada} g de salada (criança come a metade).`,
      `Docinhos: ${CASAMENTO_DOCINHOS_POR_PESSOA} por pessoa. Bem-casados: ${formatDecimal(BEM_CASADOS_POR_CONVIDADO)} por convidado. Bolo: ${CASAMENTO_BOLO_G_POR_PESSOA} g por pessoa.`,
      `Espumante para o brinde: 1 garrafa de 750 ml para cada ${ADULTOS_POR_ESPUMANTE} adultos. As demais bebidas seguem a calculadora de bebidas, com ${pct(FRACAO_ADULTOS_QUE_BEBEM)} dos adultos bebendo álcool.`,
      "Buffets fechados por pessoa já incluem parte disso — use a lista para conferir o que está (e o que não está) no contrato.",
    ],
    faq: (n) => [
      {
        pergunta: "Quantos salgados por pessoa no casamento?",
        resposta: `Em coquetel volante, ${COQUETEL_SALGADOS.adulto} por adulto. Se houver jantar, ${JANTAR_SALGADOS_POR_PESSOA} por pessoa bastam como entrada.`,
      },
      {
        pergunta: "Quantos bem-casados por convidado?",
        resposta:
          "Um e meio por convidado cobre a lembrancinha e quem pega mais de um. Se o bem-casado for só lembrancinha de saída, um por casal ou família pode bastar.",
      },
      {
        pergunta: n ? `Quantas garrafas de espumante para ${n} convidados?` : "Quantas garrafas de espumante para o brinde?",
        resposta: n
          ? `Cerca de ${Math.ceil((n * 0.9) / ADULTOS_POR_ESPUMANTE)} garrafas de 750 ml só para o brinde (uma taça por adulto). Se o espumante for servido a noite toda, conte o dobro ou o triplo.`
          : `Uma garrafa de 750 ml rende 6 taças: conte 1 garrafa para cada ${ADULTOS_POR_ESPUMANTE} adultos só para o brinde.`,
      },
      {
        pergunta: "Coquetel ou jantar: o que sai mais barato?",
        resposta:
          "O coquetel tende a sair mais barato e mais simples de servir, mas pede bastante salgado. O jantar custa mais por pessoa e precisa de mesa para todos.",
      },
      {
        pergunta: "Calculo para todos os convidados da lista?",
        resposta:
          "Casamentos têm em média 80% de comparecimento. Confirme a presença antes de fechar o número com o buffet — muitos cobram por pessoa confirmada.",
      },
    ],
    variacoes: (n) => {
      const base = estadoPadrao("casamento", n);
      return [
        { rotulo: "Jantar em vez de coquetel", estado: { ...base, input: { ...base.input, formato: "jantar" } } },
        { rotulo: "Sem crianças", estado: { ...base, input: { ...base.input, adultos: n, criancas: 0 } } },
        { rotulo: "Festa de 7 horas", estado: { ...base, input: { ...base.input, horas: 7 } } },
        {
          rotulo: "Sem bebidas alcoólicas",
          estado: { ...base, input: { ...base.input, itens: { ...base.input.itens, espumante: false } } },
        },
      ];
    },
    irmas: ["comparecimento", "bebidas", "festa-infantil"],
  },

  "cha-de-fraldas": {
    tipo: "cha-de-fraldas",
    caminho: CAMINHO_CALC["cha-de-fraldas"],
    nome: NOME_CALC["cha-de-fraldas"],
    unidade: "convidados",
    ns: [],
    nPadrao: 30,
    seoTitle: () => "Calculadora de fraldas por tamanho",
    h1: () => "Quantas fraldas de cada tamanho pedir no chá de fraldas?",
    resumo: "Pacotes por tamanho (RN a XG), lembrete do convite por inicial do nome e a comida do chá.",
    introducao: (res) => {
      const r = res as CalcResult;
      return `Com ${r.pessoas} convidados levando um pacote cada, peça ${r.destaque} — e poucos RN, que o bebê perde em semanas. A calculadora também monta o lembrete do convite (cada inicial do nome leva um tamanho) e a lista de comida do chá.`;
    },
    descricao: (res) => {
      const r = res as CalcResult;
      return `${r.destaque}: distribuição de fraldas por tamanho para o chá, lembrete pronto para o convite e lista de comida. Calculadora grátis.`;
    },
    comoCalculamos: [
      `Distribuição de referência dos pacotes: RN ${DISTRIBUICAO.RN}%, P ${DISTRIBUICAO.P}%, M ${DISTRIBUICAO.M}%, G ${DISTRIBUICAO.G}% e XG ${DISTRIBUICAO.XG}%. O bebê usa o M por mais tempo; o RN, por poucas semanas.`,
      "Se você pular algum tamanho, a parte dele é redistribuída entre os outros na mesma proporção.",
      "O lembrete do convite divide o alfabeto em faixas pela inicial do primeiro nome, levando em conta que A, M e J são iniciais muito mais comuns que U ou Y.",
      `Comida: ${SALGADOS_POR_CONVIDADO} salgados e 4 docinhos por convidado, 100 g de bolo por pessoa e bebidas para 4 horas.`,
    ],
    faq: () => [
      {
        pergunta: "Vale a pena pedir fralda RN?",
        resposta:
          "Pouca. Muitos bebês nascem já usando P, e o RN serve por poucas semanas. Peça poucos pacotes ou pule o tamanho — a calculadora redistribui.",
      },
      {
        pergunta: "Qual tamanho de fralda o bebê usa por mais tempo?",
        resposta: "O M, normalmente dos 3 aos 9 meses. Por isso ele fica com a maior parte dos pacotes.",
      },
      {
        pergunta: "Como pedir no convite sem parecer exigente?",
        resposta:
          "Uma frase leve resolve: “Se quiser levar fralda, nomes de A a F levam tamanho P…”. O lembrete pronto da calculadora já vem nesse formato.",
      },
      {
        pergunta: "E se o bebê ganhar fralda demais de um tamanho?",
        resposta:
          "Guarde a nota ou combine a troca na loja. Por isso vale espalhar os tamanhos: o que sobra de um costuma ser trocado pelo seguinte.",
      },
    ],
    irmas: ["festa-infantil", "comparecimento", "bebidas"],
  },
};

export function slugPreCalculada(pagina: PaginaCalc, n: number): string {
  return `para-${n}-${pagina.unidade}`;
}

export function nDoSlug(pagina: PaginaCalc, slug: string): number | null {
  const match = new RegExp(`^para-(\\d+)-${pagina.unidade}$`).exec(slug);
  if (!match) return null;
  const n = Number(match[1]);
  return pagina.ns.includes(n) ? n : null;
}

/** Vizinhos de N na lista de páginas pré-calculadas (até 2 de cada lado). */
export function vizinhos(pagina: PaginaCalc, n?: number): number[] {
  if (n === undefined) return pagina.ns;
  const i = pagina.ns.indexOf(n);
  return pagina.ns.slice(Math.max(0, i - 2), i + 3).filter((x) => x !== n);
}

// Falha no build se algum título passar do limite (mesma regra do blog).
for (const pagina of Object.values(PAGINAS)) {
  for (const n of [undefined, ...pagina.ns]) {
    const titulo = pagina.seoTitle(n);
    if (titulo.length > SEO_TITLE_MAX) {
      throw new Error(`Calculadora "${pagina.tipo}": título "${titulo}" passa de ${SEO_TITLE_MAX} caracteres.`);
    }
  }
}
