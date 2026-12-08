import type { CalcItem, CalcResult } from "./types";
import { PRECOS_REFERENCIA } from "./precos";

const numero1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const numero0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brl0 = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

/** 1234 → "1.234". */
export function formatInt(n: number): string {
  return numero0.format(n);
}

/** Até uma casa decimal: 8.5 → "8,5". */
export function formatDecimal(n: number): string {
  return numero1.format(n);
}

/** Gramas para texto: 850 → "850 g", 8500 → "8,5 kg". */
export function formatPeso(gramas: number): string {
  if (gramas < 1000) return `${numero0.format(Math.round(gramas))} g`;
  return `${numero1.format(gramas / 1000)} kg`;
}

/** Mililitros para texto: 600 → "600 ml", 12600 → "12,6 L". */
export function formatVolume(ml: number): string {
  if (ml < 1000) return `${numero0.format(Math.round(ml))} ml`;
  return `${numero1.format(ml / 1000)} L`;
}

export function formatBRL(valor: number): string {
  return brl.format(valor);
}

/** Sem centavos, para destaques ("R$ 1.240"). */
export function formatBRLInteiro(valor: number): string {
  return brl0.format(Math.round(valor));
}

/** Quantidade de um item na unidade base, legível. */
export function formatQuantidade(item: Pick<CalcItem, "quantidade" | "unidadeBase">): string {
  if (item.unidadeBase === "g") return formatPeso(item.quantidade);
  if (item.unidadeBase === "ml") return formatVolume(item.quantidade);
  return `${formatInt(Math.ceil(item.quantidade))} un`;
}

/** "1 saco" / "3 sacos". */
export function plural(n: number, singular: string, pluralForma: string): string {
  return `${formatInt(n)} ${n === 1 ? singular : pluralForma}`;
}

/**
 * Centos em linguagem de encomenda: 250 → "2 centos e meio", 50 → "meio
 * cento", 100 → "1 cento".
 */
export function formatCentos(unidades: number): string {
  const centos = Math.floor(unidades / 100);
  const meio = unidades % 100 >= 50;
  if (centos === 0) return meio ? "meio cento" : "0";
  const base = plural(centos, "cento", "centos");
  return meio ? `${base} e meio` : base;
}

/** Lista de compras em texto puro (copiar / WhatsApp). */
export function textoLista(resultado: CalcResult, titulo: string, link?: string): string {
  const linhas: string[] = [`*${titulo}*`, resultado.destaque, ""];
  let categoria = "";
  for (const item of resultado.itens) {
    if (item.categoria !== categoria) {
      categoria = item.categoria;
      linhas.push(`_${categoria}_`);
    }
    linhas.push(`• ${item.nome}: ${item.compra}`);
  }
  linhas.push("");
  if (resultado.custoTotal > 0) {
    linhas.push(
      `Custo estimado: ${formatBRL(resultado.custoTotal)} (${formatBRL(resultado.custoPorPessoa)} por pessoa, preços de ${PRECOS_REFERENCIA})`,
    );
  }
  if (link) linhas.push(link);
  return linhas.join("\n").trim();
}
