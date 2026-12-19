import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@rsvp/db";
import { addonsGranting } from "@/lib/pricing";

/**
 * Depois da data do evento, ele continua "vigente" por este tempo — cobre
 * festas que viram a madrugada e o pós-evento (conferir presença, exportar).
 */
export const EVENT_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * O painel do organizador fica sem anúncios enquanto ele tiver pelo menos um
 * evento vigente (ativo e com data ainda não passada, com a folga acima) com
 * o add-on `remove_ads` pago e ativo, ou com um pacote `scale` ativo (que
 * inclui a remoção de anúncios).
 *
 * Roda com o client autenticado: o RLS de `event_addons`/`events` só deixa
 * o dono ler os próprios, então não há como "herdar" a remoção de outro
 * organizador. Em erro, mostra anúncios (falha fechada para a receita, não
 * para a segurança — anúncio a mais não expõe nada).
 */
export async function organizerIsAdFree(supabase: SupabaseClient<Database>): Promise<boolean> {
  const since = new Date(Date.now() - EVENT_GRACE_MS).toISOString();
  const { count, error } = await supabase
    .from("event_addons")
    .select("id, events!inner(id)", { count: "exact", head: true })
    .in("addon", addonsGranting("remove_ads"))
    .eq("status", "active")
    .eq("events.status", "active")
    .gte("events.event_date", since);

  if (error) {
    console.error("[ads] organizerIsAdFree:", error.message);
    return false;
  }
  return (count ?? 0) > 0;
}
