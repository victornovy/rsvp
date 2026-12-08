import { CAMINHO_CALC, codificarEstado, pessoasDoEstado, type CalcEstado } from "@rsvp/calc";
import { APP_URL, SITE_URL } from "./site";

/**
 * Deep link para criar o evento no app já com o tipo, o número de
 * convidados e o cálculo (que o app decodifica, valida e grava em
 * `events.calc_snapshot`). Sem sessão, o app manda para o login e volta.
 */
export function linkCriarEvento(estado: CalcEstado): string {
  const params = new URLSearchParams({
    tipo: estado.tipo,
    convidados: String(pessoasDoEstado(estado)),
    origem: `calc-${estado.tipo}`,
    calc: codificarEstado(estado),
  });
  return `${APP_URL}/events/new?${params.toString()}`;
}

/** Link (relativo) para uma calculadora já preenchida com este estado. */
export function linkCalculadora(estado: CalcEstado): string {
  return `${CAMINHO_CALC[estado.tipo]}?s=${codificarEstado(estado)}`;
}

export function linkCalculadoraAbsoluto(estado: CalcEstado): string {
  return `${SITE_URL}${linkCalculadora(estado)}`;
}
