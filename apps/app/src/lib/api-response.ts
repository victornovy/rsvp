import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "LIMIT_REACHED"
  | "PLAN_LIMIT"
  | "RATE_LIMITED"
  | "EVENT_CANCELLED"
  | "INTERNAL_ERROR";

export function apiError(code: ApiErrorCode, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function apiOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

/**
 * 500 genérico: loga o erro real só no servidor e responde sem detalhes
 * internos (mensagens do Postgres/PostgREST revelam tabelas, colunas e
 * constraints). Ver "Convenções gerais" no CLAUDE.md da raiz.
 */
export function internalError(context: string, err: unknown) {
  const detail =
    err && typeof err === "object" && "message" in err
      ? String((err as { message: unknown }).message)
      : String(err);
  console.error(`[${context}]`, detail);
  return apiError("INTERNAL_ERROR", "Erro inesperado. Tente novamente.", 500);
}

/**
 * SQLSTATEs dos triggers e grants por coluna da migração
 * 20261206000000_enforce_people_limit.sql.
 */
export const DB_ERROR = {
  PLAN_LIMIT: "RS402",
  CAPACITY_REACHED: "RS409",
  // Padrão do Postgres: coluna/tabela sem permissão de escrita (grants por
  // coluna em events, mesma migração).
  INSUFFICIENT_PRIVILEGE: "42501",
} as const;

export function hasDbErrorCode(err: unknown, code: string): boolean {
  return !!err && typeof err === "object" && "code" in err && (err as { code: unknown }).code === code;
}

export function planLimitMessage(cap: number) {
  return `O plano atual deste evento permite até ${cap} pessoas. Para liberar mais, adicione convidados no painel "Plano do evento".`;
}

export function planLimitError(cap: number) {
  return apiError("PLAN_LIMIT", planLimitMessage(cap), 402);
}

/**
 * Traduz os erros dos triggers de limite para a resposta da API; qualquer
 * outro erro vira o 500 genérico.
 */
export function dbWriteError(context: string, err: unknown) {
  if (hasDbErrorCode(err, DB_ERROR.CAPACITY_REACHED)) {
    return apiError(
      "LIMIT_REACHED",
      "Lotação máxima do evento atingida. Não há vagas suficientes para o grupo informado.",
      409,
    );
  }
  if (hasDbErrorCode(err, DB_ERROR.PLAN_LIMIT)) {
    const detail = Number((err as { details?: unknown }).details);
    return apiError(
      "PLAN_LIMIT",
      Number.isFinite(detail) && detail > 0
        ? planLimitMessage(detail)
        : "O máximo de pessoas está acima do plano deste evento.",
      402,
    );
  }
  if (hasDbErrorCode(err, DB_ERROR.INSUFFICIENT_PRIVILEGE)) {
    return apiError("FORBIDDEN", "Operação não permitida.", 403);
  }
  return internalError(context, err);
}
