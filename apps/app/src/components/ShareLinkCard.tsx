"use client";

import { useState } from "react";
import { CheckIcon, LinkIcon } from "@/components/icons";
import { AddonReviewSheet } from "@/components/upsell/AddonReviewSheet";
import { FLAT_ADDON_PRICES, formatBRL } from "@/lib/pricing";
import { trackFunnel, trackShownOnce } from "@/lib/funnel";

/** Miniatura da página do convidado com o espaço do anúncio em destaque. */
function MiniPublicPage() {
  return (
    <div
      className="w-[92px] shrink-0 overflow-hidden rounded-xl border border-line bg-paper shadow-stamp"
      aria-hidden="true"
    >
      <div className="h-7 bg-plum" />
      <div className="space-y-1 p-1.5">
        <div className="h-1.5 w-3/4 rounded bg-ink/70" />
        <div className="h-1 w-1/2 rounded bg-ink/30" />
        <div className="mt-1.5 flex h-6 items-center justify-center rounded border border-dashed border-guava bg-guava-light text-[7px] font-bold uppercase tracking-wide text-guava">
          anúncio
        </div>
        <div className="h-3 rounded-full bg-guava/80" />
      </div>
    </div>
  );
}

/**
 * Link público do evento com o botão de copiar. Quando o evento ainda
 * mostra anúncios, copiar o link (o momento em que o organizador vai
 * divulgar a página) abre, uma única vez, a oferta de tirar os anúncios.
 *
 * Para não incomodar: só aparece depois da ação de copiar, nunca sozinha;
 * "Agora não" grava `dismissed` no funil e a oferta não volta para este
 * evento (o servidor deixa de mandar `offerRemoveAds`). A compra continua
 * disponível no "Plano do evento".
 */
export function ShareLinkCard({
  eventId,
  eventTitle,
  url,
  offerRemoveAds,
}: {
  eventId: string;
  eventTitle: string;
  url: string;
  /** Evento ativo, com anúncios e sem a oferta dispensada antes. */
  offerRemoveAds: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerClosed, setOfferClosed] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);

    if (offerRemoveAds && !offerClosed && !offerOpen) {
      setOfferOpen(true);
      trackShownOnce({ eventId, addon: "remove_ads", placement: "copy_link" });
    }
  }

  function dismiss() {
    setOfferOpen(false);
    setOfferClosed(true);
    trackFunnel({ eventId, addon: "remove_ads", step: "dismissed", placement: "copy_link" });
  }

  function openReview() {
    trackFunnel({ eventId, addon: "remove_ads", step: "clicked", placement: "copy_link" });
    setReviewOpen(true);
  }

  return (
    <>
      <div className="flex items-center gap-2 rounded-2xl bg-paper px-3.5 py-2.5 text-xs text-ink-muted">
        <LinkIcon width={14} height={14} className="shrink-0 text-ink-faint" />
        <span className="min-w-0 flex-1 truncate">{url}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-ink/30"
        >
          {copied ? (
            <CheckIcon width={14} height={14} className="text-mint" />
          ) : (
            <LinkIcon width={14} height={14} />
          )}
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>

      {offerOpen && (
        <div
          className="mt-3 animate-fade-up rounded-2xl border border-line bg-paper p-3.5"
          role="status"
          aria-live="polite"
        >
          <div className="flex gap-3">
            <MiniPublicPage />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                Link copiado. Seus convidados vão ver anúncios nesta página.
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                Tire os anúncios desta página e do seu painel até o dia do evento. Pagamento único.
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={openReview}
              className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-ink/90"
            >
              Tirar anúncios · {formatBRL(FLAT_ADDON_PRICES.remove_ads.amountCents)}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="rounded-full px-3 py-2 text-[13px] font-semibold text-ink-muted transition hover:text-ink"
            >
              Agora não
            </button>
          </div>
        </div>
      )}

      <AddonReviewSheet
        open={reviewOpen}
        eventId={eventId}
        eventTitle={eventTitle}
        addon="remove_ads"
        placement="copy_link"
        onClose={() => setReviewOpen(false)}
      />
    </>
  );
}
