import type { PurchasableAddonId } from "@/lib/pricing";
import type { FunnelPlacement } from "@/lib/funnel";
import { isMercadoPagoCheckoutUrl } from "@/lib/checkout-url";

export type StartCheckoutResult = { ok: true } | { ok: false; message: string };

/**
 * Cria o checkout no servidor e leva a pessoa para a página de pagamento
 * do Mercado Pago. O preço nunca sai daqui: o servidor resolve pelo
 * catálogo a partir do add-on/pacote.
 */
export async function startCheckout(
  eventId: string,
  addon: PurchasableAddonId,
  peopleLimit: number | undefined,
  placement: FunnelPlacement,
): Promise<StartCheckoutResult> {
  const res = await fetch(`/api/checkout/${eventId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ addon, people_limit: peopleLimit, placement }),
  }).catch(() => null);

  const json = await res?.json().catch(() => null);

  if (!res?.ok) {
    return { ok: false, message: json?.error?.message ?? "Não foi possível iniciar o pagamento." };
  }

  const url = typeof json?.init_point === "string" ? json.init_point : "";
  if (!isMercadoPagoCheckoutUrl(url)) {
    return { ok: false, message: "Não foi possível iniciar o pagamento." };
  }

  window.location.assign(url);
  return { ok: true };
}
