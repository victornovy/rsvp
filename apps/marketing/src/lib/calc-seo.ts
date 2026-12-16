import type { Metadata } from "next";
import { calcularEstado, estadoPadrao, type CalcTipo } from "@rsvp/calc";
import { buildMetadata } from "./seo";
import { PAGINAS, nDoSlug, slugPreCalculada } from "./calc-pages";

/**
 * Metadata (title, description, canonical, OG com o destaque) de uma calculadora.
 *
 * As páginas pré-calculadas (`para-N-…`) são `noindex, follow`: o texto delas é
 * quase todo igual ao da calculadora principal (só os números mudam), e o
 * AdSense recusou o site por "conteúdo de baixo valor" com elas no índice.
 * Continuam no ar para quem chega por link e passam autoridade pelos links.
 */
export function calcMetadata(tipo: CalcTipo, n?: number): Metadata {
  const pagina = PAGINAS[tipo];
  const resultado = calcularEstado(estadoPadrao(tipo, n ?? pagina.nPadrao));
  const metadata = buildMetadata({
    title: pagina.seoTitle(n),
    socialTitle: n ? resultado.destaque : pagina.h1(),
    description: pagina.descricao(resultado, n),
    path: n ? `${pagina.caminho}/${slugPreCalculada(pagina, n)}` : pagina.caminho,
    ogEyebrow: "Calculadora",
  });
  return n ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

export function calcStaticParams(tipo: CalcTipo): Array<{ slug: string }> {
  const pagina = PAGINAS[tipo];
  return pagina.ns.map((n) => ({ slug: slugPreCalculada(pagina, n) }));
}

export function calcN(tipo: CalcTipo, slug: string): number | null {
  return nDoSlug(PAGINAS[tipo], slug);
}
