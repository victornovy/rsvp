import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, internalError } from "@/lib/api-response";
import { getPaidScaleCents, getPeopleCap } from "@/lib/addons";
import { addonsGranting, type AddonId } from "@/lib/pricing";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, max_people, is_paid")
    .eq("id", params.id)
    .maybeSingle();

  if (eventError) {
    return internalError("/api/events/[id]/billing", eventError);
  }
  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }

  // RLS ("owner reads addons"/"owner reads payments") já garante que só o
  // dono do evento lê essas duas listas.
  const [{ data: addons, error: addonsError }, { data: payments, error: paymentsError }] =
    await Promise.all([
      supabase
        .from("event_addons")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false }),
      // Só tentativas que o Mercado Pago já notificou: checkouts abertos e
      // abandonados (intenção sem pagamento) não entram no histórico.
      supabase
        .from("payments")
        .select("*")
        .eq("event_id", event.id)
        .not("provider_payment_id", "is", null)
        .order("created_at", { ascending: false }),
    ]);

  if (addonsError) {
    return internalError("/api/events/[id]/billing", addonsError);
  }
  if (paymentsError) {
    return internalError("/api/events/[id]/billing", paymentsError);
  }

  const activeAddons = (addons ?? []).filter((a) => a.status === "active");
  const grants = (feature: AddonId) =>
    activeAddons.some((a) => (addonsGranting(feature) as string[]).includes(a.addon));
  let peopleCap: number;
  let paidScaleCents: number;
  try {
    [peopleCap, paidScaleCents] = await Promise.all([
      getPeopleCap(supabase, event.id),
      getPaidScaleCents(supabase, event.id),
    ]);
  } catch (err) {
    return internalError("/api/events/[id]/billing", err);
  }

  return apiOk({
    baseMaxPeople: event.max_people,
    effectiveMaxPeople: Math.min(event.max_people, peopleCap),
    // Teto contratado: até onde o organizador pode subir o max_people.
    peopleCap,
    isPaid: event.is_paid,
    // Pacote `scale` inclui sem anúncios e WhatsApp.
    adsRemoved: grants("remove_ads"),
    whatsappActive: grants("whatsapp"),
    // Crédito de upgrade: o próximo pacote cobra só a diferença.
    paidScaleCents,
    addons: addons ?? [],
    payments: payments ?? [],
  });
}
