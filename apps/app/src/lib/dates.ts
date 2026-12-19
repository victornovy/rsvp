/**
 * Datas e horas sempre no fuso de Brasília.
 *
 * Sem `timeZone`, o `Intl` usa o fuso de quem formata: no servidor (Netlify)
 * isso é UTC, e um evento às 18:00 aparecia como 21:00 no convite, no painel
 * e no CSV (e de 21:00 à meia-noite, no dia seguinte). No navegador o
 * resultado ainda divergia do HTML vindo do servidor. O produto atende só o
 * Brasil; um fuso por evento fica para quando houver eventos fora dele.
 */
export const EVENT_TIME_ZONE = "America/Sao_Paulo";

export function formatInEventTimeZone(
  iso: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: EVENT_TIME_ZONE }).format(
    new Date(iso),
  );
}
