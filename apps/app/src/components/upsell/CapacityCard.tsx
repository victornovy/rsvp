"use client";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { useEffect } from "react";
import { OPEN_TIERS_EVENT, type OpenTiersDetail } from "@/lib/plan-events";
import { trackFunnel, trackShownOnce } from "@/lib/funnel";
import { upgradeTiers } from "@/components/upsell/ScaleUpsellCard";

interface CapacityCardProps {
  eventId: string;
  confirmed: number;
  /** Lotação efetiva: menor entre max_people e o teto contratado. */
  effectiveMax: number;
  /** Teto contratado (o limite grátis ou o pacote). */
  peopleCap: number;
  active: boolean;
}

/** Quando faltar até 20% das vagas (no mínimo 3), avisamos antes de lotar. */
function isNearlyFull(confirmed: number, max: number) {
  return max - confirmed <= Math.max(3, Math.ceil(max * 0.2));
}

/**
 * Lotação do evento com aviso antes de lotar. Se o organizador só reduziu o
 * próprio limite, o caminho é Editar (sem custo); se já está no teto
 * contratado, é liberar mais vagas.
 */
export function CapacityCard({ eventId, confirmed, effectiveMax, peopleCap, active }: CapacityCardProps) {
  const remaining = Math.max(effectiveMax - confirmed, 0);
  const full = remaining === 0;
  const nearlyFull = !full && isNearlyFull(confirmed, effectiveMax);
  const belowOwnCap = effectiveMax < peopleCap;
  const canBuyMore = upgradeTiers(peopleCap).length > 0;
  const showNudge = active && (full || nearlyFull) && (belowOwnCap || canBuyMore);

  const barTone = full ? "bg-guava" : nearlyFull ? "bg-amber" : "bg-mint";
  const offersPurchase = showNudge && !belowOwnCap;

  useEffect(() => {
    if (offersPurchase) trackShownOnce({ eventId, addon: "scale", placement: "capacity_card" });
  }, [offersPurchase, eventId]);

  function openTiers() {
    trackFunnel({ eventId, addon: "scale", step: "clicked", placement: "capacity_card" });
    window.dispatchEvent(
      new CustomEvent<OpenTiersDetail>(OPEN_TIERS_EVENT, { detail: { placement: "capacity_card" } }),
    );
  }

  const percent = effectiveMax > 0 ? Math.min(100, (confirmed / effectiveMax) * 100) : 0;

  return (
    <div className="rounded-card border border-line bg-card p-5">
      <div className="flex items-baseline justify-between">
        <p className="font-mono text-2xl font-semibold text-ink">
          {confirmed}
          <span className="text-base text-ink-faint">/{effectiveMax}</span>
        </p>
        <p className="text-xs text-ink-muted">confirmados</p>
      </div>
      <div
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-paper"
        role="progressbar"
        aria-label="Lotação do evento"
        aria-valuemin={0}
        aria-valuemax={effectiveMax}
        aria-valuenow={confirmed}
      >
        <div className={cn("h-full rounded-full transition-all", barTone)} style={{ width: `${percent}%` }} />
      </div>

      {showNudge && (
        <div className={cn("mt-4 rounded-2xl p-3.5", full ? "bg-clay-light" : "bg-amber-light")}>
          <p className="text-sm font-semibold text-ink">
            {full ? "Evento lotado" : `Falta${remaining === 1 ? "" : "m"} ${remaining} vaga${remaining === 1 ? "" : "s"}`}
          </p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
            {full ? "Novos convidados veem a mensagem de lotação esgotada. " : "Quando lotar, novos convidados não conseguem confirmar. "}
            {belowOwnCap
              ? `Seu plano permite até ${peopleCap} pessoas: dá para aumentar o limite em Editar, sem custo.`
              : full
                ? "Liberando mais vagas, o link volta a aceitar confirmações na hora."
                : ""}
          </p>
          {belowOwnCap ? (
            <Button href={`/events/${eventId}/edit`} size="sm" className="mt-3">
              Aumentar o limite (até {peopleCap})
            </Button>
          ) : (
            <Button
              size="sm"
              variant={full ? "primary" : "secondary"}
              className="mt-3"
              onClick={openTiers}
            >
              Liberar mais vagas
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
