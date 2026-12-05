import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "LIMIT_REACHED"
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
