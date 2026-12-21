"use client";

import { useEffect, useState } from "react";

/** Depois do início, por quanto tempo ainda mostramos "está acontecendo". */
const HAPPENING_WINDOW_MS = 6 * 3_600_000;

function parts(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  return {
    dias: Math.floor(totalSeconds / 86_400),
    horas: Math.floor((totalSeconds % 86_400) / 3_600),
    min: Math.floor((totalSeconds % 3_600) / 60),
    seg: totalSeconds % 60,
  };
}

/**
 * Contagem regressiva até o evento. Só aparece depois de montar no
 * navegador: o relógio do servidor e o do convidado diferem, e calcular no
 * servidor faria o HTML divergir na hidratação.
 */
export function Countdown({ eventDateIso, accent, soft }: { eventDateIso: string; accent: string; soft: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) return null;

  const start = new Date(eventDateIso).getTime();
  const remaining = start - now;

  if (remaining <= 0) {
    if (-remaining > HAPPENING_WINDOW_MS) return null;
    return (
      <p
        className="mt-5 rounded-2xl px-4 py-3 text-center text-sm font-semibold"
        style={{ backgroundColor: soft, color: accent }}
      >
        É hoje! O evento já começou.
      </p>
    );
  }

  const { dias, horas, min, seg } = parts(remaining);
  const tiles = [
    { label: dias === 1 ? "dia" : "dias", value: dias },
    { label: horas === 1 ? "hora" : "horas", value: horas },
    { label: "min", value: min },
    { label: "seg", value: seg },
  ];

  return (
    <div className="mt-5" role="timer" aria-label={`Faltam ${dias} dias, ${horas} horas e ${min} minutos`}>
      <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">Faltam</p>
      <div className="mt-1.5 grid grid-cols-4 gap-2" aria-hidden="true">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl px-2 py-2.5 text-center" style={{ backgroundColor: soft }}>
            <p className="font-mono text-2xl font-semibold tabular-nums" style={{ color: accent }}>
              {String(tile.value).padStart(2, "0")}
            </p>
            <p className="text-[11px] font-medium text-ink-muted">{tile.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
