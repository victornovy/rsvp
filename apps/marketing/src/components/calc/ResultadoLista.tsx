import { NOME_CALC, textoLembrete, textoLista, type CalcEstado, type CalcResult } from "@rsvp/calc";
import { linkCalculadoraAbsoluto } from "@/lib/calc-links";
import { LembreteConvite } from "./LembreteConvite";
import { ResultSummary } from "./ResultSummary";
import { ResultTable } from "./ResultTable";
import { ShareButtons } from "./ShareButtons";

/**
 * Resultado de uma calculadora de lista de compras. Sem hooks: o servidor
 * renderiza o do estado inicial (sem custo de hidratação) e o CalcApp
 * renderiza o mesmo componente no navegador depois que a pessoa mexe.
 */
export function ResultadoLista({ estado, resultado }: { estado: CalcEstado; resultado: CalcResult }) {
  const texto = textoLista(resultado, `${NOME_CALC[estado.tipo]} — lista de compras`, linkCalculadoraAbsoluto(estado));
  const lembrete = estado.tipo === "cha-de-fraldas" ? textoLembrete(estado.input) : "";
  return (
    <>
      <ResultSummary resultado={resultado} />
      <ResultTable itens={resultado.itens} />
      {lembrete && <LembreteConvite texto={lembrete} />}
      {resultado.itens.length > 0 && <ShareButtons tipo={estado.tipo} texto={texto} />}
    </>
  );
}
