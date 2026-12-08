"use client";

import { useMemo, useState } from "react";
import type { Json } from "@rsvp/db";
import {
  CALCULADORA_DO_EVENTO,
  NOME_CALC,
  PRECOS_REFERENCIA,
  ajustarEstado,
  calcularEstado,
  codificarEstado,
  CAMINHO_CALC,
  estadoPadrao,
  formatBRL,
  normalizarEstado,
  pessoasDoEstado,
  type CalcEstado,
  type CalcResult,
  type PublicoDividido,
} from "@rsvp/calc";

const MARKETING_URL = process.env.NEXT_PUBLIC_MARKETING_URL ?? "";

function linkCalculadora(estado: CalcEstado) {
  return `${MARKETING_URL}${CAMINHO_CALC[estado.tipo]}?s=${codificarEstado(estado)}`;
}

/**
 * Lista de compras do evento (painel do organizador). Com o cálculo salvo
 * pela calculadora do site (`events.calc_snapshot`), mostra o cálculo
 * original e recalcula para os confirmados; sem ele, leva à calculadora.
 * É conteúdo do próprio painel, não uma oferta: não registra funil.
 */
export function CalcShoppingCard({
  snapshot,
  confirmed,
  split,
}: {
  snapshot: Json | null;
  confirmed: number;
  /** Adultos x crianças confirmados, quando o evento pergunta a idade de todos. */
  split?: PublicoDividido;
}) {
  const original = useMemo(() => normalizarEstado(snapshot), [snapshot]);
  const [paraConfirmados, setParaConfirmados] = useState(false);
  const [aberta, setAberta] = useState(false);

  if (!original) {
    return (
      <div className="rounded-card border border-line bg-card p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Lista de compras</p>
        <p className="mt-1.5 text-sm text-ink-muted">
          Quanto de comida e bebida comprar para {confirmed > 0 ? `${confirmed} confirmados` : "este evento"}?
        </p>
        <a
          href={`${MARKETING_URL}/calculadoras`}
          target="_blank"
          rel="noopener"
          className="mt-3 inline-flex text-sm font-semibold text-guava hover:text-guava-dark"
        >
          Calcular quantidades para este evento →
        </a>
      </div>
    );
  }

  if (original.tipo === "comparecimento") {
    const comida = estadoPadrao(CALCULADORA_DO_EVENTO[original.input.evento], Math.max(1, confirmed));
    return (
      <div className="rounded-card border border-line bg-card p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Previsão de público</p>
        <p className="mt-1.5 text-sm text-ink">
          Você estimou o público de {original.input.convidados} convidados ·{" "}
          <strong className="font-semibold">{confirmed} confirmados até agora</strong>
        </p>
        <a
          href={linkCalculadora(comida)}
          target="_blank"
          rel="noopener"
          className="mt-3 inline-flex text-sm font-semibold text-guava hover:text-guava-dark"
        >
          Calcular {NOME_CALC[comida.tipo].toLowerCase()} para os confirmados →
        </a>
      </div>
    );
  }

  const pessoasOriginal = pessoasDoEstado(original);
  const atual = paraConfirmados ? ajustarEstado(original, confirmed, split) : original;
  const resultado = calcularEstado(atual) as CalcResult;
  const diferenca = confirmed - pessoasOriginal;

  return (
    <div className="rounded-card border border-line bg-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
        Lista de compras · {NOME_CALC[original.tipo]}
      </p>
      <p className="mt-1.5 text-sm text-ink">
        Calculada para {pessoasOriginal} {pessoasOriginal === 1 ? "pessoa" : "pessoas"} ·{" "}
        <strong className="font-semibold">{confirmed} confirmados até agora</strong>
        {diferenca !== 0 && (
          <span className="text-ink-muted"> ({diferenca > 0 ? `+${diferenca}` : diferenca})</span>
        )}
      </p>

      <div className="mt-3 rounded-2xl bg-paper px-4 py-3">
        <p className="font-display text-lg text-ink">{resultado.destaque}</p>
        {resultado.custoTotal > 0 && (
          <p className="mt-0.5 text-xs text-ink-muted">
            Custo estimado {formatBRL(resultado.custoTotal)} · preços de referência de {PRECOS_REFERENCIA}
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {confirmed > 0 && (
          <button
            type="button"
            onClick={() => setParaConfirmados((v) => !v)}
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-ink/80"
          >
            {paraConfirmados ? `Voltar para ${pessoasOriginal} pessoas` : "Recalcular para os confirmados"}
          </button>
        )}
        <button
          type="button"
          onClick={() => setAberta((v) => !v)}
          aria-expanded={aberta}
          className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/30"
        >
          {aberta ? "Esconder lista" : "Ver lista completa"}
        </button>
      </div>

      {aberta && (
        <>
          <ul className="mt-4 divide-y divide-line text-sm">
            {resultado.itens.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-2">
                <span className="text-ink">{item.nome}</span>
                <span className="shrink-0 text-right text-ink-muted">{item.compra}</span>
              </li>
            ))}
          </ul>
          <a
            href={linkCalculadora(atual)}
            target="_blank"
            rel="noopener"
            className="mt-3 inline-flex text-sm font-semibold text-guava hover:text-guava-dark"
          >
            Ajustar na calculadora →
          </a>
        </>
      )}
    </div>
  );
}
