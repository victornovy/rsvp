"use client";

import { useState } from "react";
import { CheckoutReviewSheet } from "@/components/upsell/CheckoutReviewSheet";
import { useToast } from "@/components/ui/Toast";
import { startCheckout } from "@/lib/checkout-client";
import { FLAT_ADDON_PRICES, formatBRL, type FlatAddonId, type PurchasableAddonId } from "@/lib/pricing";
import type { FunnelPlacement } from "@/lib/funnel";

export const ADDON_INCLUDES: Record<PurchasableAddonId, string> = {
  scale: "Mais vagas, página sem anúncios e convite por WhatsApp",
  remove_ads: "Página do convidado e seu painel sem anúncios até o evento",
  whatsapp: "Envio pelo WhatsApp para todos os convidados",
};

/**
 * Revisão da compra de um add-on de preço fixo, aberta pelas ofertas da
 * página do evento. O preço exibido vem do catálogo, mas quem cobra é o
 * servidor (o client só manda o add-on).
 */
export function AddonReviewSheet({
  open,
  eventId,
  eventTitle,
  addon,
  placement,
  onClose,
}: {
  open: boolean;
  eventId: string;
  eventTitle: string;
  addon: FlatAddonId;
  placement: FunnelPlacement;
  onClose: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const price = FLAT_ADDON_PRICES[addon];

  async function confirm() {
    setBusy(true);
    const result = await startCheckout(eventId, addon, undefined, placement);
    if (!result.ok) {
      setBusy(false);
      onClose();
      toast.error(result.message);
    }
    // Com sucesso, o navegador já está indo para o Mercado Pago.
  }

  return (
    <CheckoutReviewSheet
      open={open}
      heading={price.label}
      rows={[
        { label: "Evento", value: eventTitle },
        { label: "Inclui", value: <span className="font-normal">{ADDON_INCLUDES[addon]}</span> },
        {
          label: "Valor",
          value: (
            <>
              {formatBRL(price.amountCents)}{" "}
              <span className="font-normal text-ink-muted">· pagamento único</span>
            </>
          ),
        },
        { label: "Formas", value: <span className="font-normal">Pix ou cartão</span> },
      ]}
      note="Se o pagamento não for concluído, nada muda no seu evento."
      busy={busy}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
}
