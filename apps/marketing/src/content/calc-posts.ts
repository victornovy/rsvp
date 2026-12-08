import type { CalcTipo } from "@rsvp/calc";

/**
 * Posts do blog ligados a cada calculadora (bloco "Leia também" e hub).
 *
 * Ordem = prioridade; a página mostra os 3 primeiros que existem em
 * content/blog. Os slugs da pauta das calculadoras (ainda não escritos)
 * já estão listados primeiro: ao publicar o post com exatamente esse slug,
 * ele passa a aparecer sozinho. Posts são escritos por uma pessoa a partir
 * da pauta — não gere o texto deles no código.
 */
export const CALC_POSTS: Record<CalcTipo | "hub", string[]> = {
  churrasco: [
    "quanto-de-carne-por-pessoa-churrasco",
    "lista-de-compras-churrasco",
    "churrasco-para-muita-gente",
    "quantos-convidados-realmente-comparecem",
    "modelos-mensagem-confirmacao-presenca",
    "como-montar-lista-de-convidados",
  ],
  "festa-infantil": [
    "quantos-salgados-por-pessoa-festa-infantil",
    "quantos-docinhos-por-pessoa",
    "checklist-festa-infantil",
    "como-montar-lista-de-convidados",
    "modelos-mensagem-confirmacao-presenca",
    "quantos-convidados-realmente-comparecem",
  ],
  bebidas: [
    "quantas-cervejas-por-pessoa",
    "quanto-gelo-para-festa",
    "quantos-convidados-realmente-comparecem",
    "como-montar-lista-de-convidados",
  ],
  comparecimento: [
    "quantos-convidados-realmente-comparecem",
    "como-pedir-confirmacao-de-presenca",
    "modelos-mensagem-confirmacao-presenca",
    "o-que-significa-rsvp",
  ],
  casamento: [
    "quantos-salgados-por-pessoa-casamento",
    "quantidade-de-bebida-para-casamento",
    "checklist-rsvp-casamento",
    "quantos-convidados-realmente-comparecem",
    "lista-de-presentes-de-casamento",
  ],
  "cha-de-fraldas": [
    "quantas-fraldas-de-cada-tamanho",
    "como-organizar-cha-de-bebe",
    "como-montar-lista-de-convidados",
    "modelos-mensagem-confirmacao-presenca",
  ],
  hub: [
    "como-organizar-uma-festa",
    "quantos-convidados-realmente-comparecem",
    "como-montar-lista-de-convidados",
    "modelos-mensagem-confirmacao-presenca",
  ],
};
