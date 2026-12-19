"use client";

import { SCALE_TIERS, formatBRL, scaleUpgradeCents, type ScaleTier } from "@/lib/pricing";
import { cn } from "@/lib/cn";

/** Pacotes que aumentam o teto atual. */
export function upgradeTiers(cap: number): ScaleTier[] {
  return SCALE_TIERS.filter((tier) => tier.peopleLimit > cap);
}

/** Menor pacote que comporta `desired`; o maior, se nenhum comportar. */
export function recommendedTier(cap: number, desired: number): ScaleTier | null {
  const tiers = upgradeTiers(cap);
  return tiers.find((tier) => tier.peopleLimit >= desired) ?? tiers[tiers.length - 1] ?? null;
}

interface ScaleUpsellCardProps {
  /** Teto contratado hoje (o limite grátis ou o pacote atual). */
  cap: number;
  /** Já pago pelos pacotes ativos: o upgrade cobra só a diferença. */
  paidScaleCents?: number;
  /** Quantas pessoas a pessoa pediu. */
  desired: number;
  selected: number | null;
  onSelect: (peopleLimit: number) => void;
  onDismiss: () => void;
  isFree: boolean;
}

const contactUrl = `${process.env.NEXT_PUBLIC_MARKETING_URL ?? ""}/contato`;

/**
 * Oferta de mais vagas, mostrada no lugar exato em que a pessoa pediu mais
 * do que o plano permite. Nunca bloqueia: sempre há a saída de manter o
 * limite atual sem pagar.
 */
export function ScaleUpsellCard({
  cap,
  paidScaleCents = 0,
  desired,
  selected,
  onSelect,
  onDismiss,
  isFree,
}: ScaleUpsellCardProps) {
  const tiers = upgradeTiers(cap);
  const recommended = recommendedTier(cap, desired);
  const biggest = SCALE_TIERS[SCALE_TIERS.length - 1]!;
  const beyondCatalog = desired > biggest.peopleLimit;

  if (tiers.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-paper p-4" role="status" aria-live="polite">
        <p className="text-sm font-semibold text-ink">Este evento já está no maior pacote ({cap} pessoas).</p>
        <p className="mt-1 text-[13px] text-ink-muted">
          Precisa de mais?{" "}
          <a href={contactUrl} className="font-semibold text-guava underline" target="_blank" rel="noreferrer">
            Fale com a gente
          </a>
          .
        </p>
        <button type="button" onClick={onDismiss} className="mt-3 text-[13px] font-semibold text-ink-muted underline">
          Manter {cap}
        </button>
      </div>
    );
  }

  const heading =
    recommended && !beyondCatalog && desired > cap + 1
      ? `Para ${desired} pessoas, libere o pacote até ${recommended.peopleLimit}`
      : `Seu evento vai passar de ${cap} pessoas?`;

  return (
    <div
      className="animate-fade-up rounded-2xl border border-guava/30 bg-guava-light/60 p-4"
      role="status"
      aria-live="polite"
    >
      <p className="text-sm font-semibold text-ink">{heading}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
        {isFree ? `O plano grátis vai até ${cap}. ` : `O pacote atual vai até ${cap}. `}
        Libere mais vagas só para este evento, com pagamento único — sem assinatura. Todo pacote já
        inclui página sem anúncios e convite por WhatsApp
        {paidScaleCents > 0 ? ", e você paga só a diferença do pacote atual." : "."}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-x-2 gap-y-3" role="radiogroup" aria-label="Pacotes de vagas">
        {tiers.map((tier) => {
          const tooSmall = tier.peopleLimit < desired && tier !== recommended;
          const isRecommended = tier === recommended;
          const isSelected = selected === tier.peopleLimit;
          return (
            <button
              key={tier.peopleLimit}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={tooSmall}
              onClick={() => onSelect(tier.peopleLimit)}
              className={cn(
                "relative rounded-2xl border bg-card p-3 text-center transition",
                isSelected ? "border-guava ring-2 ring-guava/25" : "border-line hover:border-guava/60",
                tooSmall && "cursor-not-allowed opacity-40 hover:border-line",
              )}
            >
              {isRecommended && (
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-guava px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Recomendado
                </span>
              )}
              <span className="block font-mono text-sm font-semibold text-ink">até {tier.peopleLimit}</span>
              <span className="block text-xs text-ink-muted">
                {formatBRL(scaleUpgradeCents(tier.amountCents, paidScaleCents))}
              </span>
              {tooSmall && <span className="sr-only"> — menor que {desired} pessoas</span>}
            </button>
          );
        })}
      </div>

      {beyondCatalog && (
        <p className="mt-3 text-[13px] text-ink-muted">
          Mais de {biggest.peopleLimit} pessoas?{" "}
          <a href={contactUrl} className="font-semibold text-guava underline" target="_blank" rel="noreferrer">
            Fale com a gente
          </a>
          .
        </p>
      )}

      <p className="mt-3 text-[11px] text-ink-faint">
        ✓ Anti-penetra (QR na entrada) continua grátis em qualquer pacote.
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="mt-3 block w-full text-center text-[13px] font-semibold text-ink-muted underline"
      >
        Agora não, manter {cap}
      </button>
    </div>
  );
}
