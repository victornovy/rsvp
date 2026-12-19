import { createSupabaseServiceClient } from "@rsvp/db";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiOk, internalError } from "@/lib/api-response";
import { checkoutCreateSchema } from "@/lib/validation";
import { resolveAddonPrice } from "@/lib/pricing";
import { createCheckoutPreference } from "@/lib/mercadopago";
import { getPaidScaleCents, getPeopleCap, hasActiveAddon } from "@/lib/addons";

/** Checkouts abertos (sem pagamento ainda) por evento numa janela de 10 min. */
const MAX_OPEN_CHECKOUTS = 5;
const OPEN_CHECKOUT_WINDOW_MS = 10 * 60 * 1000;

/**
 * Inicia o pagamento de um add-on.
 *
 * Mistura os dois clients de propósito: o autenticado (RLS) prova que o
 * evento é do usuário e lê o plano atual; o service-role só grava a
 * intenção em `payments`, que não tem policy de escrita para o dono.
 */
export async function POST(
  request: Request,
  { params }: { params: { eventId: string } },
) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError("UNAUTHORIZED", "É necessário estar autenticado.", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = checkoutCreateSchema.safeParse(body);

  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues.map((issue) => issue.message).join("; "),
      400,
    );
  }

  // Preço e pacote saem sempre do catálogo; o client só diz qual quer.
  // Aqui só valida; o valor final (com crédito de upgrade) vem depois.
  if (!resolveAddonPrice(parsed.data.addon, parsed.data.people_limit)) {
    return apiError("VALIDATION_ERROR", "Add-on ou opção inválida.", 400);
  }

  // RLS garante que só o dono do evento chega até aqui.
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id")
    .eq("id", params.eventId)
    .maybeSingle();

  if (eventError) {
    return internalError("/api/checkout/[eventId]", eventError);
  }
  if (!event) {
    return apiError("NOT_FOUND", "Evento não encontrado.", 404);
  }

  // Não vende o que o evento já tem (um pacote `scale` já inclui sem
  // anúncios e WhatsApp). Upgrade de pacote cobra só a diferença do que já
  // foi pago, lido dos pagamentos aprovados via RLS — nunca do client.
  let paidScaleCents = 0;
  try {
    if (parsed.data.addon === "scale") {
      const cap = await getPeopleCap(supabase, event.id);
      if ((parsed.data.people_limit ?? 0) <= cap) {
        return apiError("VALIDATION_ERROR", `Este evento já permite até ${cap} pessoas.`, 400);
      }
      paidScaleCents = await getPaidScaleCents(supabase, event.id);
    } else if (await hasActiveAddon(supabase, event.id, parsed.data.addon)) {
      return apiError("VALIDATION_ERROR", "Este recurso já está ativo neste evento.", 400);
    }
  } catch (err) {
    return internalError("/api/checkout/[eventId]", err);
  }

  const price = resolveAddonPrice(parsed.data.addon, parsed.data.people_limit, paidScaleCents);
  if (!price) {
    return apiError("VALIDATION_ERROR", "Add-on ou opção inválida.", 400);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    // Sem URL pública o Mercado Pago não consegue avisar o webhook nem
    // devolver a pessoa: melhor não cobrar.
    return internalError("/api/checkout/[eventId]", "NEXT_PUBLIC_APP_URL não configurada");
  }

  const service = createSupabaseServiceClient();

  // Anti-abuso: limita checkouts abertos (sem pagamento) por evento.
  const since = new Date(Date.now() - OPEN_CHECKOUT_WINDOW_MS).toISOString();
  const { count: openCount, error: countError } = await service
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event.id)
    .is("provider_payment_id", null)
    .gte("created_at", since);

  if (countError) {
    return internalError("/api/checkout/[eventId]", countError);
  }
  if ((openCount ?? 0) >= MAX_OPEN_CHECKOUTS) {
    return apiError(
      "RATE_LIMITED",
      "Muitas tentativas de pagamento em pouco tempo. Aguarde alguns minutos e tente de novo.",
      429,
    );
  }

  // Intenção de pagamento: a fonte de verdade de evento/add-on/pacote/valor
  // para o webhook. `checkout_id = id` marca esta linha como a intenção.
  const checkoutId = crypto.randomUUID();
  const { error: intentError } = await service.from("payments").insert({
    id: checkoutId,
    checkout_id: checkoutId,
    event_id: event.id,
    addon: parsed.data.addon,
    people_limit: price.peopleLimit,
    provider: "mercadopago",
    amount_cents: price.amountCents,
    status: "pending",
  });

  if (intentError) {
    return internalError("/api/checkout/[eventId]", intentError);
  }

  // Funil: grava pelo client autenticado (RLS de funnel_events); falhar
  // aqui não impede a compra.
  const { error: funnelError } = await supabase.from("funnel_events").insert({
    event_id: event.id,
    addon: parsed.data.addon,
    step: "checkout_started",
    placement: parsed.data.placement ?? "plan_panel",
  });
  if (funnelError) {
    console.error("[checkout] funil:", funnelError.message);
  }

  let initPoint: string;
  try {
    const preference = await createCheckoutPreference({
      title: price.title,
      amountCents: price.amountCents,
      checkoutId,
      addon: parsed.data.addon,
      returnUrl: `${appUrl}/events/${event.id}?checkout=${checkoutId}`,
      notificationUrl: `${appUrl}/api/webhooks/mercadopago`,
    });
    initPoint = preference.initPoint;
  } catch (err) {
    // Erros do SDK do Mercado Pago (ou token ausente) ficam só no log.
    console.error("[checkout] falha ao criar preferência:", err instanceof Error ? err.message : "erro desconhecido");
    await service.from("payments").update({ status: "rejected" }).eq("id", checkoutId);
    return apiError("INTERNAL_ERROR", "Não foi possível iniciar o pagamento.", 500);
  }

  return apiOk({ init_point: initPoint, checkout_id: checkoutId }, { status: 201 });
}
