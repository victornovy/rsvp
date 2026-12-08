"use client";

import { useState } from "react";
import type { CalcTipo } from "@rsvp/calc";
import { trackEvent } from "@/lib/analytics";

/** Copiar a lista, mandar pelo WhatsApp (wa.me) ou imprimir. */
export function ShareButtons({ tipo, texto }: { tipo: CalcTipo; texto: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    trackEvent("calc_share", { tipo, canal: "copiar" });
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sem permissão de área de transferência: o usuário ainda pode imprimir ou usar o WhatsApp.
    }
  }

  const botao =
    "inline-flex items-center justify-center rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/30";

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button type="button" onClick={copiar} className={botao}>
        {copiado ? "Lista copiada ✓" : "Copiar lista"}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noopener"
        onClick={() => trackEvent("calc_share", { tipo, canal: "whatsapp" })}
        className={botao}
      >
        Enviar no WhatsApp
      </a>
      <button
        type="button"
        onClick={() => {
          trackEvent("calc_share", { tipo, canal: "imprimir" });
          window.print();
        }}
        className={botao}
      >
        Imprimir
      </button>
    </div>
  );
}
