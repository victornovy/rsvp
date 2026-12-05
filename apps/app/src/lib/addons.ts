import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@rsvp/db";
import { FREE_PEOPLE_LIMIT, type AddonId } from "@/lib/pricing";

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

export async function hasActiveAddon(
  supabase: SupabaseClient<Database>,
  eventId: string,
  addon: AddonId,
): Promise<boolean> {
  const { count } = await supabase
    .from("event_addons")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("addon", addon)
    .eq("status", "active");

  return (count ?? 0) > 0;
}
