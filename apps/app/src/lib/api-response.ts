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
  | "INVITE_ONLY"
  | "INVITE_CANCELLED"
  | "COMPANION_LIMIT"
  | "NOT_CONFIRMED"
  | "CREDENTIAL_USED"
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
 * SQLSTATEs dos triggers e grants por coluna das migrações
 * 20261206000000_enforce_people_limit.sql e 20261209000000_invite_list.sql.
 */
export const DB_ERROR = {
  PLAN_LIMIT: "RS402",
  CAPACITY_REACHED: "RS409",
  INVITE_ONLY: "RS403",
  INVITE_CANCELLED: "RS410",
  NOT_CONFIRMED: "RS412",
  // Credencial que já passou pela portaria não volta atrás (migração
  // 20261219040000_credentials_used_final.sql).
  CREDENTIAL_USED: "RS423",
  COMPANION_LIMIT: "RS422",
  // Padrão do Postgres para "nenhuma linha" (respond_invite: convite não
  // encontrado ou de outro organizador).
  NO_DATA_FOUND: "P0002",
  // Padrão do Postgres: coluna/tabela sem permissão de escrita (grants por
  // coluna em events, mesma migração).
  INSUFFICIENT_PRIVILEGE: "42501",
} as const;

export const CREDENTIAL_USED_MESSAGE =
  "Esta pessoa já entrou no evento: a credencial usada não pode ser revogada nem reemitida.";

export function hasDbErrorCode(err: unknown, code: string): boolean {
  return !!err && typeof err === "object" && "code" in err && (err as { code: unknown }).code === code;
}

export function planLimitMessage(cap: number) {
  return `O plano atual deste evento permite até ${cap} pessoas. Para liberar mais, adicione convidados no painel "Plano do evento".`;
}

export function companionLimitMessage(allowed: number) {
  if (allowed === 0) return "Este convite não inclui acompanhantes.";
  return `Este convite permite até ${allowed} acompanhante${allowed === 1 ? "" : "s"}.`;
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
  if (hasDbErrorCode(err, DB_ERROR.INVITE_ONLY)) {
    return apiError("INVITE_ONLY", "Este evento é só para convidados da lista.", 403);
  }
  if (hasDbErrorCode(err, DB_ERROR.INVITE_CANCELLED)) {
    return apiError("INVITE_CANCELLED", "Este convite foi cancelado pelo organizador.", 410);
  }
  if (hasDbErrorCode(err, DB_ERROR.COMPANION_LIMIT)) {
    const detail = Number((err as { details?: unknown }).details);
    return apiError(
      "COMPANION_LIMIT",
      Number.isFinite(detail)
        ? companionLimitMessage(detail)
        : "Há mais acompanhantes do que este convite permite.",
      422,
    );
  }
  if (hasDbErrorCode(err, DB_ERROR.NOT_CONFIRMED)) {
    return apiError("NOT_CONFIRMED", "Esta pessoa não está com presença confirmada.", 409);
  }
  if (hasDbErrorCode(err, DB_ERROR.CREDENTIAL_USED)) {
    return apiError("CREDENTIAL_USED", CREDENTIAL_USED_MESSAGE, 409);
  }
  if (hasDbErrorCode(err, DB_ERROR.NO_DATA_FOUND)) {
    return apiError("NOT_FOUND", "Convite não encontrado.", 404);
  }
  if (hasDbErrorCode(err, DB_ERROR.INSUFFICIENT_PRIVILEGE)) {
    return apiError("FORBIDDEN", "Operação não permitida.", 403);
  }
  return internalError(context, err);
}
