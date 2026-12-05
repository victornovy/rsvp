export type AddonId = "scale" | "remove_ads" | "custom_domain" | "whatsapp";

export interface ScaleTier {
  peopleLimit: number;
  amountCents: number;
}

/**
 * Catalog of paid add-ons, shared between the app (checkout/enforcement)
 * and the marketing site (pricing page) — a single source of truth so the
 * public price list can never drift from what's actually charged.
 *
 * Everything here is a one-off purchase per event; there is no
 * subscription/recurring billing in this phase. Prices in BRL cents. The
 * anti-penetra feature is deliberately absent from this list: it is
 * included free on every event, paid add-ons or not.
 */
/**
 * Máximo de pessoas confirmadas por evento no plano grátis. Acima disso só
 * com um add-on `scale` ativo. Espelhado no banco pela migração
 * 20261206000000_enforce_people_limit.sql — mude os dois juntos.
 */
export const FREE_PEOPLE_LIMIT = 25;

export const SCALE_TIERS: ScaleTier[] = [
  { peopleLimit: 50, amountCents: 2990 },
  { peopleLimit: 100, amountCents: 4990 },
  { peopleLimit: 200, amountCents: 8990 },
  { peopleLimit: 500, amountCents: 14990 },
];

export const FLAT_ADDON_PRICES: Record<Exclude<AddonId, "scale">, { label: string; amountCents: number }> = {
  remove_ads: { label: "Remover anúncios", amountCents: 1990 },
  custom_domain: { label: "Domínio próprio", amountCents: 3990 },
  whatsapp: { label: "Convite por WhatsApp", amountCents: 990 },
};

export function formatBRL(amountCents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    amountCents / 100,
  );
}

export interface ResolvedAddonPrice {
  title: string;
  amountCents: number;
  peopleLimit: number | null;
}

/** Validates the requested add-on/tier and resolves its price. Returns null if invalid. */
export function resolveAddonPrice(addon: AddonId, peopleLimit?: number | null): ResolvedAddonPrice | null {
  if (addon === "scale") {
    const tier = SCALE_TIERS.find((t) => t.peopleLimit === peopleLimit);
    if (!tier) return null;
    return {
      title: `Mais convidados — até ${tier.peopleLimit} pessoas`,
      amountCents: tier.amountCents,
      peopleLimit: tier.peopleLimit,
    };
  }

  const flat = FLAT_ADDON_PRICES[addon];
  if (!flat) return null;
  return { title: flat.label, amountCents: flat.amountCents, peopleLimit: null };
}
