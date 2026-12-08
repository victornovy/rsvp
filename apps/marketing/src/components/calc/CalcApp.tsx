"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  NOME_CALC,
  NOME_EVENTO,
  calcularEstado,
  decodificarEstado,
  estadoPadrao,
  formatInt,
  pessoasDoEstado,
  type CalcEstado,
  type CalcResult,
  type ComparecimentoResult,
} from "@rsvp/calc";
import { trackEvent } from "@/lib/analytics";
import { linkCalculadora, linkCalculadoraAbsoluto } from "@/lib/calc-links";
import { SITE_NAME } from "@/lib/site";
import {
  BebidasForm,
  CasamentoForm,
  ChaDeFraldasForm,
  ChurrascoForm,
  ComparecimentoForm,
  FestaInfantilForm,
} from "./CalcForm";
import { ResultadoLista } from "./ResultadoLista";
import { RsvpCta } from "./RsvpCta";
import { ShareButtons } from "./ShareButtons";

/**
 * Calculadora interativa. O HTML do servidor já vem com o resultado do
 * estado inicial (o Google indexa sem JS); no navegador, cada mudança
 * recalcula na hora. `?s=<estado>` na URL restaura um cálculo compartilhado.
 */
export function CalcApp({
  inicial,
  n,
  resultadoServidor,
}: {
  inicial: CalcEstado;
  n?: number;
  /**
   * Resultado do estado inicial já renderizado no servidor. Fica na tela até
   * a primeira mudança: assim a tabela não precisa ser hidratada (menos
   * trabalho de JS no carregamento, que pesava no celular).
   */
  resultadoServidor?: React.ReactNode;
}) {
  const [estado, setEstado] = useState<CalcEstado>(inicial);
  const [mudou, setMudou] = useState(false);
  const mexeu = useRef(false);
  const enviou = useRef(false);
  const tipo = inicial.tipo;

  useEffect(() => {
    const restaurado = decodificarEstado(new URLSearchParams(window.location.search).get("s"));
    if (restaurado && restaurado.tipo === tipo) {
      setEstado(restaurado);
      setMudou(true);
    }
    trackEvent("calc_view", n ? { tipo, n: String(n) } : { tipo });
  }, [tipo, n]);

  // calc_submit uma vez por visita, quando a pessoa para de mexer no formulário.
  useEffect(() => {
    if (!mexeu.current || enviou.current) return;
    const timer = window.setTimeout(() => {
      enviou.current = true;
      trackEvent("calc_submit", { tipo, pessoas: String(pessoasDoEstado(estado)) });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [estado, tipo]);

  const atualizar = (novo: CalcEstado) => {
    mexeu.current = true;
    setMudou(true);
    setEstado(novo);
  };

  const resultado = useMemo(() => calcularEstado(estado), [estado]);

  return (
    <div className="space-y-6">
      <section aria-labelledby="calc-form" className="rounded-card border border-line bg-card p-5 sm:p-6 print:hidden">
        <h2 id="calc-form" className="font-display text-lg text-ink">
          Ajuste a conta
        </h2>
        <div className="mt-4">
          {/* Os Suspense dividem a hidratação em partes: o React hidrata uma de
              cada vez e devolve a vez ao navegador entre elas (sem uma
              tarefa longa que trave a página no celular). */}
          <Suspense>
            <Formulario estado={estado} onChange={atualizar} />
          </Suspense>
        </div>
      </section>

      <section id="resultado" aria-label="Resultado" className="space-y-4 scroll-mt-6">
        <Suspense>
          {!mudou && resultadoServidor ? (
            resultadoServidor
          ) : resultado.tipo === "comparecimento" ? (
            <ResultadoComparecimento estado={estado} resultado={resultado} />
          ) : (
            <ResultadoLista estado={estado} resultado={resultado} />
          )}
        </Suspense>
      </section>

      <Suspense>
        <RsvpCta estado={estado} />
      </Suspense>
    </div>
  );
}

function Formulario({ estado, onChange }: { estado: CalcEstado; onChange: (e: CalcEstado) => void }) {
  switch (estado.tipo) {
    case "churrasco":
      return <ChurrascoForm input={estado.input} onChange={(input) => onChange({ tipo: "churrasco", input })} />;
    case "festa-infantil":
      return <FestaInfantilForm input={estado.input} onChange={(input) => onChange({ tipo: "festa-infantil", input })} />;
    case "bebidas":
      return <BebidasForm input={estado.input} onChange={(input) => onChange({ tipo: "bebidas", input })} />;
    case "casamento":
      return <CasamentoForm input={estado.input} onChange={(input) => onChange({ tipo: "casamento", input })} />;
    case "cha-de-fraldas":
      return <ChaDeFraldasForm input={estado.input} onChange={(input) => onChange({ tipo: "cha-de-fraldas", input })} />;
    case "comparecimento":
      return <ComparecimentoForm input={estado.input} onChange={(input) => onChange({ tipo: "comparecimento", input })} />;
  }
}

function ResultadoComparecimento({ estado, resultado }: { estado: CalcEstado; resultado: ComparecimentoResult }) {
  const comida = estadoPadrao(resultado.calculadora, resultado.estimativa);
  const bebidas = estadoPadrao("bebidas", resultado.estimativa);
  const s = resultado.porStatus;
  const texto = [
    `*Quantos convidados vão — ${NOME_EVENTO[resultado.evento]}*`,
    resultado.destaque,
    `Faixa: ${resultado.faixa}.`,
    `${SITE_NAME}: ${linkCalculadoraAbsoluto(estado)}`,
  ].join("\n");
  return (
    <>
      <div className="rounded-card bg-plum p-5 text-white sm:p-6">
        <p className="font-mono text-[11px] uppercase tracking-widest text-guava-bright">Previsão</p>
        <p className="mt-1 font-display text-2xl leading-snug sm:text-3xl" aria-live="polite">
          {resultado.destaque}
        </p>
        <p className="mt-2 text-sm text-white/80">
          Na prática, {resultado.faixa}. Uma estimativa assim erra para mais ou para menos — com
          confirmação de presença, você troca o palpite pela lista de quem respondeu.
        </p>
        {s && (
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[
              ["Confirmaram", s.confirmados],
              ["Talvez", s.talvez],
              ["Sem resposta", s.semResposta],
              ["Não vão", s.recusaram],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="rounded-2xl bg-white/10 px-3 py-2">
                <dt className="text-white/70">{rotulo}</dt>
                <dd className="font-mono text-lg">{formatInt(Number(valor))}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {resultado.estimativa > 0 && (
        <div className="flex flex-wrap gap-2 print:hidden">
          <a
            href={linkCalculadora(comida)}
            className="inline-flex items-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-ink/80"
          >
            Calcular comida para {formatInt(resultado.estimativa)} →
          </a>
          {resultado.calculadora !== "bebidas" && (
            <a
              href={linkCalculadora(bebidas)}
              className="inline-flex items-center rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/30"
            >
              Calcular bebidas para {formatInt(resultado.estimativa)}
            </a>
          )}
          <ShareButtons tipo="comparecimento" texto={texto} />
        </div>
      )}
    </>
  );
}
