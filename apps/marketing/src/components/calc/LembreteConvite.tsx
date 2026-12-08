"use client";

import { useState } from "react";
import { trackEvent } from "@/lib/analytics";

/** Lembrete do chá de fraldas, pronto para colar no convite. */
export function LembreteConvite({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="rounded-card border border-line bg-card p-5">
      <h3 className="font-display text-base text-ink">Lembrete para o convite</h3>
      <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-muted">{texto}</pre>
      <button
        type="button"
        onClick={async () => {
          trackEvent("calc_share", { tipo: "cha-de-fraldas", canal: "copiar-lembrete" });
          try {
            await navigator.clipboard.writeText(texto);
            setCopiado(true);
            window.setTimeout(() => setCopiado(false), 2000);
          } catch {
            // sem área de transferência: o texto continua visível para copiar à mão
          }
        }}
        className="mt-3 inline-flex rounded-full border border-line px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/30 print:hidden"
      >
        {copiado ? "Lembrete copiado ✓" : "Copiar lembrete"}
      </button>
    </div>
  );
}
