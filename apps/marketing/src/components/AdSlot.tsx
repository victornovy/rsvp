"use client";

import { useEffect } from "react";
import Script from "next/script";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Bloco de anúncio do AdSense no site de marketing. Fica só no conteúdo
 * editorial (blog e calculadoras), nunca na home, em preços ou em contato —
 * páginas de conversão, onde o anúncio tiraria a atenção do "Criar evento
 * grátis". Nas calculadoras, nunca entre o resultado e o convite para criar
 * a lista (ver `CalcLayout`).
 *
 * Sem `NEXT_PUBLIC_ADSENSE_CLIENT` não renderiza nada. O espaço é reservado
 * (sem salto de layout, que pesa no Core Web Vitals) e some se o AdSense
 * não tiver anúncio para servir.
 */
export function AdSlot({ className = "my-10" }: { className?: string }) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const slot = process.env.NEXT_PUBLIC_ADSENSE_SLOT;

  useEffect(() => {
    if (!client) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Adblock ou script ainda não carregado: o bloco só fica vazio.
    }
  }, [client]);

  if (!client) return null;

  return (
    <aside className={`ad-slot print:hidden ${className}`} aria-label="Publicidade">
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
