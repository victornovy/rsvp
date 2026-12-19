/**
 * Todos os add-ons que podem existir no banco. `custom_domain` saiu de venda
 * (não há roteamento de domínio ainda), mas continua no tipo para ler
 * compras antigas no histórico.
 */
export type AddonId = "scale" | "remove_ads" | "custom_domain" | "whatsapp";

/** Add-ons à venda hoje. */
export const PURCHASABLE_ADDONS = ["scale", "remove_ads", "whatsapp"] as const;
export type PurchasableAddonId = (typeof PURCHASABLE_ADDONS)[number];
export type FlatAddonId = Exclude<PurchasableAddonId, "scale">;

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
export const FREE_PEOPLE_LIMIT = 30;

/**
 * Pacotes de "Mais convidados" à venda (revisados em 12/2026 frente aos
 * concorrentes). Compras antigas de outros tamanhos (50/100/200/500)
 * continuam valendo: o banco lê o `people_limit` gravado em `event_addons`,
 * não este catálogo.
 */
export const SCALE_TIERS: ScaleTier[] = [
  { peopleLimit: 60, amountCents: 1990 },
  { peopleLimit: 150, amountCents: 2990 },
  { peopleLimit: 300, amountCents: 4990 },
  { peopleLimit: 1000, amountCents: 7990 },
];

/**
 * Add-ons avulsos que qualquer pacote `scale` ativo já inclui: quem paga por
 * mais convidados tem o evento sem anúncios e o convite por WhatsApp sem
 * comprar mais nada. Os avulsos continuam à venda para quem fica no grátis.
 */
export const INCLUDED_WITH_SCALE: readonly FlatAddonId[] = ["remove_ads", "whatsapp"];

/**
 * Add-ons cujo registro ativo libera o recurso `addon`: ele mesmo e, para os
 * incluídos no pacote, também o `scale`. Use em toda checagem de direito a
 * um recurso (anúncios, WhatsApp) em vez de procurar só o add-on avulso.
 */
export function addonsGranting(addon: AddonId): AddonId[] {
  return (INCLUDED_WITH_SCALE as readonly string[]).includes(addon) ? [addon, "scale"] : [addon];
}

/**
 * Menor valor cobrado num upgrade de pacote. Só entra em jogo quando o
 * crédito do que já foi pago (pacotes antigos, mais caros) cobre o pacote
 * novo inteiro — o Mercado Pago não aceita cobrança de R$ 0.
 */
export const MIN_UPGRADE_CENTS = 499;

/**
 * Valor de um upgrade de pacote: o preço do pacote novo menos o que o evento
 * já pagou pelos pacotes `scale` ativos (`paidScaleCents`), nunca abaixo de
 * `MIN_UPGRADE_CENTS`. Sem pacote anterior, é o preço cheio.
 */
export function scaleUpgradeCents(tierCents: number, paidScaleCents: number): number {
  if (paidScaleCents <= 0) return tierCents;
  return Math.max(tierCents - paidScaleCents, MIN_UPGRADE_CENTS);
}

export const FLAT_ADDON_PRICES: Record<FlatAddonId, { label: string; amountCents: number }> = {
  remove_ads: { label: "Remover anúncios", amountCents: 499 },
  whatsapp: { label: "Convite por WhatsApp", amountCents: 499 },
};

/** Nome de qualquer add-on, inclusive os que saíram de venda (histórico). */
export const ADDON_LABELS: Record<AddonId, string> = {
  scale: "Mais convidados",
  remove_ads: FLAT_ADDON_PRICES.remove_ads.label,
  custom_domain: "Domínio próprio",
  whatsapp: FLAT_ADDON_PRICES.whatsapp.label,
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

/**
 * Validates the requested add-on/tier and resolves its price. Returns null if
 * invalid. For `scale`, `paidScaleCents` is what the event already paid for
 * its active packages: an upgrade charges only the difference.
 */
export function resolveAddonPrice(
  addon: AddonId,
  peopleLimit?: number | null,
  paidScaleCents = 0,
): ResolvedAddonPrice | null {
  if (!(PURCHASABLE_ADDONS as readonly string[]).includes(addon)) return null;
  if (addon === "scale") {
    const tier = SCALE_TIERS.find((t) => t.peopleLimit === peopleLimit);
    if (!tier) return null;
    const isUpgrade = paidScaleCents > 0;
    return {
      title: `Mais convidados — até ${tier.peopleLimit} pessoas${isUpgrade ? " (upgrade)" : ""}`,
      amountCents: scaleUpgradeCents(tier.amountCents, paidScaleCents),
      peopleLimit: tier.peopleLimit,
    };
  }

  const flat = FLAT_ADDON_PRICES[addon as FlatAddonId];
  if (!flat) return null;
  return { title: flat.label, amountCents: flat.amountCents, peopleLimit: null };
}

export function isPurchasableAddon(addon: string): addon is PurchasableAddonId {
  return (PURCHASABLE_ADDONS as readonly string[]).includes(addon);
}
