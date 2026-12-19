import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@rsvp/db";
import { FREE_PEOPLE_LIMIT, addonsGranting, type AddonId } from "@/lib/pricing";

/**
 * Teto contratado do evento: o limite do plano grátis, ou o maior
 * `people_limit` de um add-on `scale` ativo. É o máximo que o organizador
 * pode gravar em `events.max_people`.
 *
 * O banco aplica a mesma regra (`event_people_cap` e os triggers da
 * migração 20261206000000_enforce_people_limit.sql); esta versão serve para
 * responder com erro claro antes de bater no trigger e para a UI.
 */
export async function getPeopleCap(
  supabase: SupabaseClient<Database>,
  eventId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from("event_addons")
    .select("people_limit")
    .eq("event_id", eventId)
    .eq("addon", "scale")
    .eq("status", "active")
    .order("people_limit", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return Math.max(FREE_PEOPLE_LIMIT, data?.people_limit ?? 0);
}

/**
 * Lotação efetiva: o `max_people` que o organizador escolheu, nunca acima do
 * teto contratado. `max_people` sozinho não é confiável — pode ter sido
 * gravado antes de um add-on ser cancelado, por exemplo.
 */
export async function getEffectiveMaxPeople(
  supabase: SupabaseClient<Database>,
  eventId: string,
  baseMaxPeople: number,
): Promise<number> {
  return Math.min(baseMaxPeople, await getPeopleCap(supabase, eventId));
}

/**
 * O evento tem direito ao recurso do add-on: ele mesmo ativo ou, para
 * `remove_ads`/`whatsapp`, um pacote `scale` ativo, que os inclui
 * (`addonsGranting` em @rsvp/pricing).
 */
export async function hasActiveAddon(
  supabase: SupabaseClient<Database>,
  eventId: string,
  addon: AddonId,
): Promise<boolean> {
  const { count } = await supabase
    .from("event_addons")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .in("addon", addonsGranting(addon))
    .eq("status", "active");

  return (count ?? 0) > 0;
}

/**
 * Quanto o evento já pagou pelos pacotes `scale` ativos — o crédito de um
 * upgrade, que cobra só a diferença (`scaleUpgradeCents`). Lê o valor do
 * pagamento aprovado que ativou cada pacote; sem pacote, 0.
 *
 * Roda com o client autenticado: o RLS de `event_addons` e `payments` só
 * mostra o que é do dono do evento.
 */
export async function getPaidScaleCents(
  supabase: SupabaseClient<Database>,
  eventId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from("event_addons")
    .select("payments!event_addons_payment_id_fkey(amount_cents, status)")
    .eq("event_id", eventId)
    .eq("addon", "scale")
    .eq("status", "active");

  if (error) throw error;
  return (data ?? []).reduce((sum, row) => {
    const payment = row.payments;
    return payment && payment.status === "approved" ? sum + payment.amount_cents : sum;
  }, 0);
}
