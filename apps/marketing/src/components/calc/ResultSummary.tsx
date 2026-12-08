import { PRECOS_REFERENCIA, formatBRL, formatInt, type CalcResult } from "@rsvp/calc";

/** Destaque do cálculo, custo total e por pessoa, e a data dos preços. */
export function ResultSummary({ resultado }: { resultado: CalcResult }) {
  return (
    <div className="rounded-card bg-plum p-5 text-white sm:p-6">
      <p className="font-mono text-[11px] uppercase tracking-widest text-guava-bright">Resultado</p>
      <p className="mt-1 font-display text-2xl leading-snug sm:text-3xl" aria-live="polite">
        {resultado.destaque}
      </p>
      {resultado.custoTotal > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-white/10 px-4 py-3">
            <dt className="text-white/70">Custo estimado</dt>
            <dd className="mt-0.5 font-mono text-lg">{formatBRL(resultado.custoTotal)}</dd>
          </div>
          <div className="rounded-2xl bg-white/10 px-4 py-3">
            <dt className="text-white/70">Por pessoa</dt>
            <dd className="mt-0.5 font-mono text-lg">{formatBRL(resultado.custoPorPessoa)}</dd>
          </div>
        </dl>
      )}
      <p className="mt-3 text-xs text-white/70">
        {formatInt(resultado.pessoas)} {resultado.pessoas === 1 ? "pessoa" : "pessoas"} · preços médios de
        referência de {PRECOS_REFERENCIA}
      </p>
    </div>
  );
}
