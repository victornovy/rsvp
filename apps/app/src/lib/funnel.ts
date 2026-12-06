import type { PurchasableAddonId } from "@/lib/pricing";

/**
 * Funil de venda dos add-ons (tabela `funnel_events`, migração
 * 20261208000000_funnel_events.sql). As listas abaixo espelham os `check`
 * da tabela — mude os dois juntos.
 */
export const FUNNEL_PLACEMENTS = [
  "copy_link",
  "whatsapp_section",
  "plan_panel",
  "event_form",
  "capacity_card",
] as const;
export type FunnelPlacement = (typeof FUNNEL_PLACEMENTS)[number];

/** Etapas que o client grava; `checkout_started` é gravada pelo servidor. */
export const CLIENT_FUNNEL_STEPS = ["shown", "clicked", "dismissed"] as const;
export type ClientFunnelStep = (typeof CLIENT_FUNNEL_STEPS)[number];

export interface FunnelSignal {
  eventId: string | null;
  addon: PurchasableAddonId;
  step: ClientFunnelStep;
  placement: FunnelPlacement;
}

/**
 * Grava uma etapa do funil sem bloquear a interface: falha de rede ou de
 * limite não pode atrapalhar o organizador. `keepalive` deixa a requisição
 * terminar mesmo se a página navegar logo depois (ex.: indo pagar).
 */
export function trackFunnel(signal: FunnelSignal): void {
  if (typeof window === "undefined") return;
  fetch("/api/funnel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      event_id: signal.eventId,
      addon: signal.addon,
      step: signal.step,
      placement: signal.placement,
    }),
  }).catch(() => {});
}

/**
 * "shown" uma vez por aba: recarregar a página ou re-renderizar não infla o
 * número de exibições.
 */
export function trackShownOnce(signal: Omit<FunnelSignal, "step">): void {
  if (typeof window === "undefined") return;
  const key = `rsvp:funnel:shown:${signal.eventId ?? "new"}:${signal.addon}:${signal.placement}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    // sessionStorage indisponível (modo privado antigo): grava mesmo assim.
  }
  trackFunnel({ ...signal, step: "shown" });
}
