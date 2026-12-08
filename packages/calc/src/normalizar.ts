/**
 * Normalização de entrada vinda de fora (URL, deep link, banco). Nunca
 * lança: valor inválido vira o padrão, número sai inteiro e dentro da faixa.
 * É o que permite gravar o estado decodificado no evento sem confiar no
 * client.
 */

/** Teto de pessoas em qualquer campo — acima disso a conta perde sentido. */
export const MAX_PESSOAS = 5000;

export function registro(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === "object" && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : {};
}

export function inteiro(valor: unknown, padrao: number, min = 0, max = MAX_PESSOAS): number {
  const n = typeof valor === "number" ? valor : typeof valor === "string" ? Number(valor) : NaN;
  if (!Number.isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function booleano(valor: unknown, padrao: boolean): boolean {
  return typeof valor === "boolean" ? valor : padrao;
}

export function opcao<T extends string>(valor: unknown, opcoes: readonly T[], padrao: T): T {
  return typeof valor === "string" && (opcoes as readonly string[]).includes(valor)
    ? (valor as T)
    : padrao;
}

/** Objeto de flags (`{ bovina: true, … }`) com as chaves conhecidas. */
export function flags<K extends string>(
  valor: unknown,
  padrao: Record<K, boolean>,
): Record<K, boolean> {
  const fonte = registro(valor);
  const saida = { ...padrao };
  for (const chave of Object.keys(padrao) as K[]) {
    saida[chave] = booleano(fonte[chave], padrao[chave]);
  }
  return saida;
}

/** Lista de opções conhecidas, sem repetição. */
export function lista<T extends string>(valor: unknown, opcoes: readonly T[]): T[] {
  if (!Array.isArray(valor)) return [];
  return opcoes.filter((o) => valor.includes(o));
}
