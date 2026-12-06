"use client";

import { useEffect, useRef, useState } from "react";
import type { GuestRow } from "@/lib/guest-rows";
import { AddonReviewSheet } from "@/components/upsell/AddonReviewSheet";
import { FLAT_ADDON_PRICES, formatBRL } from "@/lib/pricing";
import { trackFunnel, trackShownOnce } from "@/lib/funnel";

const PREVIEW_GUESTS = 3;

const RESPONSE_LABEL: Record<string, string> = {
  yes: "Confirmado",
  no: "Não vai",
  pending: "Pendente",
};

/**
 * Seção do WhatsApp enquanto o add-on não está ativo: mostra como a
 * mensagem chega e para quem iria, com o envio travado.
 *
 * Para não incomodar: é o conteúdo da própria seção (não abre por cima de
 * nada); "shown" só conta quando a seção entra na tela; depois de "Agora
 * não" (gravado no funil, vale para o evento em qualquer aparelho) vira uma
 * linha recolhida que só abre se o organizador pedir.
 */
export function WhatsAppOffer({
  eventId,
  eventTitle,
  previewMessage,
  guests,
  initiallyDismissed,
}: {
  eventId: string;
  eventTitle: string;
  /** Mensagem já montada com o template do evento e o link geral. */
  previewMessage: string;
  guests: GuestRow[] | null;
  initiallyDismissed: boolean;
}) {
  const [collapsed, setCollapsed] = useState(initiallyDismissed);
  const [reviewOpen, setReviewOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (collapsed || !el) return;
    if (typeof IntersectionObserver === "undefined") {
      trackShownOnce({ eventId, addon: "whatsapp", placement: "whatsapp_section" });
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          trackShownOnce({ eventId, addon: "whatsapp", placement: "whatsapp_section" });
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [collapsed, eventId]);

  function dismiss() {
    setCollapsed(true);
    trackFunnel({ eventId, addon: "whatsapp", step: "dismissed", placement: "whatsapp_section" });
  }

  function openReview() {
    trackFunnel({ eventId, addon: "whatsapp", step: "clicked", placement: "whatsapp_section" });
    setReviewOpen(true);
  }

  const withContact = (guests ?? []).filter((g) => g.contact);
  const price = formatBRL(FLAT_ADDON_PRICES.whatsapp.amountCents);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="flex w-full items-center justify-between gap-3 rounded-card border border-dashed border-line bg-card px-4 py-3 text-left transition hover:border-ink/30"
      >
        <span className="text-[13px] text-ink-muted">Enviar links pelo WhatsApp</span>
        <span className="text-[13px] font-semibold text-guava">Ver como funciona</span>
      </button>
    );
  }

  return (
    <div ref={rootRef} className="rounded-card border border-line bg-card p-5">
      <p className="text-sm font-semibold text-ink">
        Mande o link de cada convidado direto no WhatsApp
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
        {withContact.length > 0
          ? `${withContact.length} convidado${withContact.length === 1 ? " tem" : "s têm"} telefone. A mensagem já vai pronta, com o link (ou o QR de entrada) de cada um.`
          : "A mensagem já vai pronta, com o link (ou o QR de entrada) de cada convidado que tiver telefone."}
      </p>

      <div className="mt-4 rounded-2xl bg-[#e7f3ec] p-3">
        <div className="ml-auto max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-tr-sm bg-white px-3 py-2 text-[13px] leading-relaxed text-ink shadow-stamp">
          {previewMessage}
          <p className="mt-1 text-right text-[10px] text-ink-faint">prévia</p>
        </div>
      </div>

      {withContact.length > 0 && (
        <ul className="mt-4 divide-y divide-line">
          {withContact.slice(0, PREVIEW_GUESTS).map((guest) => (
            <li key={guest.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm text-ink">{guest.name}</p>
                <p className="truncate text-xs text-ink-faint">
                  {guest.contact} · {RESPONSE_LABEL[guest.response] ?? guest.response}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink-faint">
                <span aria-hidden="true">🔒 </span>Enviar
              </span>
            </li>
          ))}
          {withContact.length > PREVIEW_GUESTS && (
            <li className="py-2.5 text-xs text-ink-faint">
              e mais {withContact.length - PREVIEW_GUESTS}
            </li>
          )}
        </ul>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={openReview}
          className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-ink/90"
        >
          Liberar envio · {price}
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="rounded-full px-3 py-2 text-[13px] font-semibold text-ink-muted transition hover:text-ink"
        >
          Agora não
        </button>
      </div>

      <AddonReviewSheet
        open={reviewOpen}
        eventId={eventId}
        eventTitle={eventTitle}
        addon="whatsapp"
        placement="whatsapp_section"
        onClose={() => setReviewOpen(false)}
      />
    </div>
  );
}
