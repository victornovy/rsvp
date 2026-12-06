"use client";

import { cn } from "@/lib/cn";

export type GateOutcome =
  | { kind: "valid"; guestName: string; manual?: boolean }
  | { kind: "already_used"; guestName: string; checkedInAt: string }
  | { kind: "invalid" }
  | { kind: "not_confirmed"; guestName: string }
  | { kind: "link_invalid" };

/** Converte o jsonb de checkin_credential/checkin_manual no resultado da tela. */
export function toGateOutcome(json: unknown, manual = false): GateOutcome {
  const r = (json ?? {}) as { result?: string; guest_name?: string; checked_in_at?: string };
  switch (r.result) {
    case "valid":
      return { kind: "valid", guestName: r.guest_name ?? "", manual };
    case "already_used":
      return { kind: "already_used", guestName: r.guest_name ?? "", checkedInAt: r.checked_in_at ?? "" };
    case "not_confirmed":
      return { kind: "not_confirmed", guestName: r.guest_name ?? "" };
    case "link_invalid":
    case "manual_disabled":
      return { kind: "link_invalid" };
    default:
      return { kind: "invalid" };
  }
}

export function playFeedback(success: boolean) {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(success ? 120 : [80, 60, 80]);
  }
  try {
    const AudioCtx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = success ? 880 : 220;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Ambiente sem suporte a Web Audio — segue sem som.
  }
}

/** Resultado em tela cheia da portaria (QR ou entrada manual). */
export function GateResult({ outcome, onNext }: { outcome: GateOutcome; onNext: () => void }) {
  return (
    <div
      className={cn(
        "animate-fade-up fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 px-6 text-center",
        outcome.kind === "valid" && "bg-mint",
        outcome.kind === "already_used" && "bg-amber",
        (outcome.kind === "invalid" || outcome.kind === "not_confirmed" || outcome.kind === "link_invalid") &&
          "bg-clay",
      )}
    >
      {outcome.kind === "valid" && (
        <>
          <p className="font-display text-4xl text-white">✓ Entrada liberada</p>
          <p className="text-lg text-white/90">{outcome.guestName}</p>
          {outcome.manual && <p className="text-sm text-white/70">Entrada manual registrada</p>}
        </>
      )}
      {outcome.kind === "already_used" && (
        <>
          <p className="font-display text-3xl text-white">Já entrou</p>
          <p className="text-lg text-white/90">{outcome.guestName}</p>
          {outcome.checkedInAt && (
            <p className="text-sm text-white/70">
              às{" "}
              {new Date(outcome.checkedInAt).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </>
      )}
      {outcome.kind === "invalid" && <p className="font-display text-3xl text-white">Credencial inválida</p>}
      {outcome.kind === "not_confirmed" && (
        <>
          <p className="font-display text-3xl text-white">Presença não confirmada</p>
          <p className="text-lg text-white/90">{outcome.guestName}</p>
        </>
      )}
      {outcome.kind === "link_invalid" && (
        <>
          <p className="font-display text-3xl text-white">Link expirado ou desativado</p>
          <p className="text-sm text-white/80">Peça um novo link da portaria ao organizador.</p>
        </>
      )}

      {outcome.kind !== "link_invalid" && (
        <button
          type="button"
          onClick={onNext}
          className="mt-6 min-w-[220px] rounded-full bg-white px-8 py-4 text-base font-bold text-ink shadow-lg active:scale-95"
        >
          Próximo
        </button>
      )}
    </div>
  );
}
