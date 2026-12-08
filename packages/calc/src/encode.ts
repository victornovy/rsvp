import { CALC_TIPOS, type CalcTipo } from "./types";
import { CALCULADORAS, type CalcEstado } from "./registro";
import { registro } from "./normalizar";

/**
 * Estado da calculadora ⇄ texto base64url, para deep links
 * (`/events/new?calc=…`, `?s=…` nas páginas). O formato carrega uma versão
 * para poder mudar no futuro sem quebrar links antigos.
 */
export const VERSAO_ESTADO = 1;
/** Acima disto o texto é recusado sem nem decodificar. */
export const MAX_ESTADO_CHARS = 2048;

function paraBase64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  bytes.forEach((b) => {
    binario += String.fromCharCode(b);
  });
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deBase64Url(codigo: string): string {
  const base64 = codigo.replace(/-/g, "+").replace(/_/g, "/");
  const binario = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function codificarEstado(estado: CalcEstado): string {
  return paraBase64Url(JSON.stringify({ v: VERSAO_ESTADO, t: estado.tipo, i: estado.input }));
}

export function ehCalcTipo(valor: unknown): valor is CalcTipo {
  return typeof valor === "string" && (CALC_TIPOS as readonly string[]).includes(valor);
}

/**
 * Decodifica e saneia um estado. Devolve null se o texto não for um estado
 * válido — nunca lança. O resultado passa pelo `normalizar` da calculadora,
 * então é seguro gravar no banco.
 */
export function decodificarEstado(codigo: string | null | undefined): CalcEstado | null {
  if (!codigo || codigo.length > MAX_ESTADO_CHARS || !/^[A-Za-z0-9_-]+$/.test(codigo)) return null;
  let bruto: unknown;
  try {
    bruto = JSON.parse(deBase64Url(codigo));
  } catch {
    return null;
  }
  return normalizarEstado(bruto);
}

/** Saneia um estado já em objeto (ex.: lido de `events.calc_snapshot`). */
export function normalizarEstado(valor: unknown): CalcEstado | null {
  const v = registro(valor);
  if (v.v !== VERSAO_ESTADO || !ehCalcTipo(v.t)) return null;
  const tipo = v.t;
  return { tipo, input: CALCULADORAS[tipo].normalizar(v.i) } as CalcEstado;
}

export type JsonValor = string | number | boolean | null | JsonValor[] | { [chave: string]: JsonValor };

/**
 * Forma gravada em `events.calc_snapshot` (a mesma do deep link, em JSON).
 * As entradas só têm números, textos, booleanos e listas — a ida e volta por
 * JSON garante o tipo que o banco espera.
 */
export function estadoParaSnapshot(estado: CalcEstado): { [chave: string]: JsonValor } {
  return JSON.parse(JSON.stringify({ v: VERSAO_ESTADO, t: estado.tipo, i: estado.input })) as {
    [chave: string]: JsonValor;
  };
}
