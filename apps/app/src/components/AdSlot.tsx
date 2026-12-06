"use client";

import { useEffect } from "react";
import Script from "next/script";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Bloco de anúncio do AdSense. Onde aparece (e onde nunca aparece):
 *
 * - `/e/:public_token` (página do convidado), salvo se o evento tem
 *   `remove_ads` ativo;
 * - painel do organizador (`/dashboard` e a página do evento), salvo se ele
 *   tem um evento vigente com `remove_ads` (`organizerIsAdFree`);
 * - nunca em formulários, login, diálogos de pagamento, na credencial do
 *   convidado nem na portaria (`/v/:linkToken`) — telas de ação, onde um
 *   clique acidental atrapalha e a política do AdSense não recomenda.
 *
 * Sem `NEXT_PUBLIC_ADSENSE_CLIENT` não renderiza nada. O espaço é reservado
 * (sem salto de layout) e some se o AdSense não tiver anúncio para servir.
 */
export function AdSlot({ hideAds, className = "my-6" }: { hideAds: boolean; className?: string }) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const slot = process.env.NEXT_PUBLIC_ADSENSE_SLOT;
  const enabled = Boolean(client) && !hideAds;

  useEffect(() => {
    if (!enabled) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Bloqueado por adblock ou script ainda não carregado — sem problema,
      // o slot só fica em branco.
    }
  }, [enabled]);

  if (!enabled) return null;

  return (
    <aside className={`ad-slot ${className}`} aria-label="Publicidade">
      <Script
        async
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
        crossOrigin="anonymous"
        strategy="afterInteractive"
      />
      <p className="mb-1.5 text-center font-mono text-[10px] uppercase tracking-widest text-ink-faint">
        Publicidade
      </p>
      <div className="min-h-[100px] overflow-hidden rounded-2xl">
        <ins
          className="adsbygoogle block"
          style={{ display: "block" }}
          data-ad-client={client}
          {...(slot ? { "data-ad-slot": slot } : {})}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
