"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { StatusBadge, type BadgeTone } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import {
  SCALE_TIERS,
  FLAT_ADDON_PRICES,
  ADDON_LABELS,
  formatBRL,
  resolveAddonPrice,
  scaleUpgradeCents,
  type AddonId,
  type PurchasableAddonId,
} from "@/lib/pricing";
import { trackFunnel, type FunnelPlacement } from "@/lib/funnel";
import { CheckoutReviewSheet } from "@/components/upsell/CheckoutReviewSheet";
import { ADDON_INCLUDES } from "@/components/upsell/AddonReviewSheet";
import { startCheckout } from "@/lib/checkout-client";
import { BILLING_CHANGED_EVENT, OPEN_TIERS_EVENT, type OpenTiersDetail } from "@/lib/plan-events";
import type { EventAddon, Payment } from "@rsvp/db";
import { formatInEventTimeZone } from "@/lib/dates";

interface Billing {
  baseMaxPeople: number;
  effectiveMaxPeople: number;
  peopleCap: number;
  isPaid: boolean;
  adsRemoved: boolean;
  whatsappActive: boolean;
  /** Já pago pelos pacotes ativos: o upgrade cobra só a diferença. */
  paidScaleCents: number;
  addons: EventAddon[];
  payments: Payment[];
}

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
  refunded: "Reembolsado",
};

function paymentStatusTone(status: string): BadgeTone {
  if (status === "approved") return "mint";
  if (status === "pending") return "amber";
  return "clay";
}


export function PlanPanel({ eventId, eventTitle }: { eventId: string; eventTitle: string }) {
  const toast = useToast();
  const rootRef = useRef<HTMLDivElement>(null);

  const [billing, setBilling] = useState<Billing | null>(null);
  const [loading, setLoading] = useState(true);
  const [review, setReview] = useState<{
    addon: PurchasableAddonId;
    peopleLimit?: number;
    placement: FunnelPlacement;
  } | null>(null);
  // Pacotes abertos pelo cartão de lotação contam como compra vinda dele.
  const tiersPlacementRef = useRef<FunnelPlacement>("plan_panel");
  const [checkingOut, setCheckingOut] = useState(false);
  const [showTiers, setShowTiers] = useState(false);

  async function loadBilling() {
    const res = await fetch(`/api/events/${eventId}/billing`).catch(() => null);
    if (res?.ok) {
      setBilling(await res.json());
    }
    setLoading(false);
  }

  useEffect(() => {
    loadBilling();

    // Avisos de outros componentes da página: pagamento confirmado
    // (CheckoutReturn) e "Liberar mais vagas" (CapacityCard).
    const onBillingChanged = () => loadBilling();
    const onOpenTiers = (e: Event) => {
      const detail = (e as CustomEvent<OpenTiersDetail | undefined>).detail;
      tiersPlacementRef.current = detail?.placement ?? "plan_panel";
      setShowTiers(true);
      rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener(BILLING_CHANGED_EVENT, onBillingChanged);
    window.addEventListener(OPEN_TIERS_EVENT, onOpenTiers);
    return () => {
      window.removeEventListener(BILLING_CHANGED_EVENT, onBillingChanged);
      window.removeEventListener(OPEN_TIERS_EVENT, onOpenTiers);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  function checkout(addon: PurchasableAddonId, peopleLimit?: number) {
    const placement = addon === "scale" ? tiersPlacementRef.current : "plan_panel";
    trackFunnel({ eventId, addon, step: "clicked", placement });
    setReview({ addon, peopleLimit, placement });
  }

  async function confirmCheckout() {
    if (!review) return;
    setCheckingOut(true);
    const result = await startCheckout(eventId, review.addon, review.peopleLimit, review.placement);
    if (!result.ok) {
      setCheckingOut(false);
      setReview(null);
      toast.error(result.message);
    }
    // Com sucesso, o navegador já está indo para o Mercado Pago.
  }

  const reviewPrice = review
    ? resolveAddonPrice(review.addon, review.peopleLimit, billing?.paidScaleCents ?? 0)
    : null;

  if (loading || !billing) {
    return (
      <div className="rounded-card border border-line bg-card p-5 text-sm text-ink-muted">
        Carregando plano…
      </div>
    );
  }

  return (
    <div ref={rootRef} id="plano" className="scroll-mt-20 space-y-4">
      <div className="rounded-card border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Plano do evento
          </p>
          <StatusBadge
            label={billing.isPaid ? "Pago" : "Grátis"}
            tone={billing.isPaid ? "mint" : "neutral"}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-paper p-3.5 text-center">
            <p className="font-mono text-lg font-semibold text-ink">{billing.effectiveMaxPeople}</p>
            <p className="text-[11px] text-ink-muted">
              Máximo de pessoas
              {billing.peopleCap > billing.effectiveMaxPeople && ` (plano: ${billing.peopleCap})`}
            </p>
          </div>
          <div className="rounded-2xl bg-paper p-3.5 text-center">
            <p className="font-mono text-lg font-semibold text-ink">
              {billing.adsRemoved ? "Não" : "Sim"}
            </p>
            <p className="text-[11px] text-ink-muted">Mostra anúncios</p>
          </div>
        </div>

        <p className="mt-3 text-xs text-ink-faint">
          O modo anti-penetra (QR code + conferência na portaria) é grátis em qualquer plano.
        </p>

        <div className="mt-5 space-y-3">
          <div>
            <button
              type="button"
              onClick={() => {
                tiersPlacementRef.current = "plan_panel";
                setShowTiers((v) => !v);
              }}
              className="text-sm font-semibold text-guava"
            >
              {showTiers ? "Esconder opções" : "Liberar mais convidados →"}
            </button>
            {showTiers && (
              <>
              <p className="mt-2 text-xs text-ink-muted">
                Todo pacote inclui página sem anúncios e convite por WhatsApp.
                {billing.paidScaleCents > 0 && " Você paga só a diferença do pacote atual."}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SCALE_TIERS.map((tier) => (
                  <button
                    key={tier.peopleLimit}
                    type="button"
                    onClick={() => checkout("scale", tier.peopleLimit)}
                    disabled={checkingOut || billing.peopleCap >= tier.peopleLimit}
                    className="rounded-2xl border border-line bg-card p-3 text-center transition hover:border-guava disabled:opacity-40"
                  >
                    <p className="font-mono text-sm font-semibold text-ink">
                      {tier.peopleLimit} pessoas
                    </p>
                    <p className="text-xs text-ink-muted">
                      {formatBRL(scaleUpgradeCents(tier.amountCents, billing.paidScaleCents))}
                    </p>
                  </button>
                ))}
              </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => checkout("remove_ads")}
              disabled={billing.adsRemoved || checkingOut}
            >
              {billing.adsRemoved
                ? "Anúncios já removidos"
                : `Remover anúncios · ${formatBRL(FLAT_ADDON_PRICES.remove_ads.amountCents)}`}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => checkout("whatsapp")}
              disabled={billing.whatsappActive || checkingOut}
            >
              {billing.whatsappActive
                ? "Convite por WhatsApp ativo"
                : `Convite por WhatsApp · ${formatBRL(FLAT_ADDON_PRICES.whatsapp.amountCents)}`}
            </Button>
          </div>
        </div>
      </div>

      {billing.payments.length > 0 && (
        <div className="rounded-card border border-line bg-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Histórico de pagamentos
          </p>
          <ul className="mt-3 divide-y divide-line">
            {billing.payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm text-ink">
                    {ADDON_LABELS[payment.addon as AddonId] ?? payment.addon}
                  </p>
                  <p className="text-xs text-ink-faint">
                    {formatInEventTimeZone(payment.created_at, { dateStyle: "short", timeStyle: "short" })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-ink-muted">
                    {formatBRL(payment.amount_cents)}
                  </span>
                  <StatusBadge
                    label={PAYMENT_STATUS_LABEL[payment.status] ?? payment.status}
                    tone={paymentStatusTone(payment.status)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {review && reviewPrice && (
        <CheckoutReviewSheet
          open
          heading={
            review.addon === "scale" ? `Liberar ${reviewPrice.peopleLimit} vagas` : ADDON_LABELS[review.addon]
          }
          rows={[
            { label: "Evento", value: eventTitle },
            ...(review.addon === "scale"
              ? [
                  {
                    label: "Vagas",
                    value: (
                      <span className="font-mono">
                        {billing.peopleCap} → {reviewPrice.peopleLimit}
                      </span>
                    ),
                  },
                  {
                    label: "Inclui",
                    value: <span className="font-normal">{ADDON_INCLUDES.scale}</span>,
                  },
                ]
              : [
                  {
                    label: "Inclui",
                    value: <span className="font-normal">{ADDON_INCLUDES[review.addon]}</span>,
                  },
                ]),
            {
              label: "Valor",
              value: (
                <>
                  {formatBRL(reviewPrice.amountCents)}{" "}
                  <span className="font-normal text-ink-muted">· pagamento único</span>
                </>
              ),
            },
            { label: "Formas", value: <span className="font-normal">Pix ou cartão</span> },
          ]}
          note="Se o pagamento não for concluído, nada muda no seu evento."
          busy={checkingOut}
          onConfirm={confirmCheckout}
          onClose={() => setReview(null)}
        />
      )}
    </div>
  );
}
