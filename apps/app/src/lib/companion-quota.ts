/**
 * Cota de acompanhantes que vale para um convite (titular).
 *
 * Mesma regra do trigger `guests_enforce_invite`: a cota do convite, se
 * houver; senão, em evento no modo lista, o padrão do evento. Um titular sem
 * cota é quem confirmou pelo link aberto antes de o evento virar lista — sem
 * isso, ele levaria até 10 acompanhantes pelo link pessoal. Nulo = sem cota
 * (modo aberto, onde vale só a lotação).
 */
export function effectiveCompanionQuota(
  companionsAllowed: number | null,
  event: { invite_mode: string; default_companions: number },
): number | null {
  if (companionsAllowed !== null) return companionsAllowed;
  return event.invite_mode === "list" ? event.default_companions : null;
}
