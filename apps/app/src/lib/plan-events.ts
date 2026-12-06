import type { FunnelPlacement } from "@/lib/funnel";

/**
 * Eventos de janela trocados entre componentes client da página do evento
 * (sem estado global): o retorno do pagamento avisa o painel de plano para
 * recarregar, e o cartão de lotação pede para abrir os pacotes de vagas.
 */
export const BILLING_CHANGED_EVENT = "rsvp:billing-changed";
export const OPEN_TIERS_EVENT = "rsvp:open-tiers";

/** `detail` do OPEN_TIERS_EVENT: de onde veio o pedido (para o funil). */
export interface OpenTiersDetail {
  placement: FunnelPlacement;
}
