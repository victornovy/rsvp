"use client";

import { pessoasDoEstado, type CalcEstado } from "@rsvp/calc";
import { FREE_PEOPLE_LIMIT } from "@rsvp/pricing";
import { trackEvent } from "@/lib/analytics";
import { linkCriarEvento } from "@/lib/calc-links";

/**
 * Bloco de conversão: logo depois do resultado, antes de qualquer anúncio.
 * Leva à criação do evento com o tipo, o número de convidados e o cálculo.
 */
export function RsvpCta({ estado }: { estado: CalcEstado }) {
  const pessoas = pessoasDoEstado(estado);
  const comparecimento = estado.tipo === "comparecimento";
  return (
    <section className="rounded-card border-2 border-guava bg-card p-5 sm:p-6 print:hidden" aria-label="Lista de confirmação">
      <p className="font-display text-xl text-ink">
        {comparecimento
          ? "Pare de estimar. Saiba exatamente quem vem."
          : `Vai chamar ${pessoas} ${pessoas === 1 ? "pessoa" : "pessoas"}? Descubra quem vem de verdade antes de comprar.`}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        {comparecimento
          ? "Mande um link de confirmação e acompanhe as respostas em tempo real — sem planilha, sem ligar para ninguém."
          : "Crie sua lista de confirmação grátis e, no painel do evento, recalcule a lista de compras para quem confirmou."}{" "}
        Grátis até {FREE_PEOPLE_LIMIT} convidados.
      </p>
      <a
        href={linkCriarEvento(estado)}
        onClick={() => trackEvent("calc_rsvp_click", { tipo: estado.tipo, pessoas: String(pessoas) })}
        className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-guava px-6 py-3 text-sm font-semibold text-white transition hover:bg-guava-dark sm:w-auto"
      >
        Criar lista de confirmação →
      </a>
    </section>
  );
}
