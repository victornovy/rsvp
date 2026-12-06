import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Payment as PaymentRow } from "@rsvp/db";

/**
 * Aplica uma notificação de pagamento do Mercado Pago no banco. Recebe o
 * pagamento JÁ rebuscado na API do Mercado Pago (nunca o payload do
 * webhook) e só usa a intenção gravada no checkout como fonte de evento,
 * add-on, pacote e valor. Tudo aqui é idempotente: pode ser chamado de novo
 * para o mesmo pagamento (o Mercado Pago repete notificações).
 */

type Service = SupabaseClient<Database>;
type PaymentStatus = "pending" | "approved" | "rejected" | "refunded";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function mapPaymentStatus(mpStatus: string | undefined): PaymentStatus {
  if (mpStatus === "approved") return "approved";
  if (mpStatus === "rejected" || mpStatus === "cancelled") return "rejected";
  if (mpStatus === "refunded" || mpStatus === "charged_back") return "refunded";
  return "pending"; // pending, in_process, authorized, in_mediation
}

function fail(context: string, err: unknown): never {
  const detail = err && typeof err === "object" && "message" in err ? String(err.message) : String(err);
  throw new Error(`${context}: ${detail}`);
}

/**
 * Grava (ou atualiza) a linha desta tentativa de pagamento e devolve o id.
 *
 * 1) Já vimos este pagamento → só atualiza o status.
 * 2) Primeira tentativa do checkout → "reivindica" a intenção (update
 *    condicional: só uma notificação concorrente vence).
 * 3) Nova tentativa do mesmo checkout (ex.: cartão recusado e depois Pix)
 *    → nova linha com os dados da intenção.
 */
async function recordAttempt(
  supabase: Service,
  intent: PaymentRow,
  providerPaymentId: string,
  status: PaymentStatus,
): Promise<string | null> {
  const { data: existing, error: existingError } = await supabase
    .from("payments")
    .select("id, checkout_id, status")
    .eq("provider_payment_id", providerPaymentId)
    .maybeSingle();
  if (existingError) fail("buscar pagamento", existingError);

  if (existing) {
    if (existing.checkout_id !== intent.id) {
      console.error("[webhook] pagamento já registrado em outro checkout", providerPaymentId);
      return null;
    }
    if (existing.status !== status) {
      const { error } = await supabase.from("payments").update({ status }).eq("id", existing.id);
      if (error) fail("atualizar status", error);
    }
    return existing.id;
  }

  const { data: claimed, error: claimError } = await supabase
    .from("payments")
    .update({ provider_payment_id: providerPaymentId, status })
    .eq("id", intent.id)
    .is("provider_payment_id", null)
    .select("id")
    .maybeSingle();
  if (claimError) fail("reivindicar intenção", claimError);
  if (claimed) return claimed.id;

  const { data: inserted, error: insertError } = await supabase
    .from("payments")
    .insert({
      checkout_id: intent.id,
      event_id: intent.event_id,
      addon: intent.addon,
      people_limit: intent.people_limit,
      amount_cents: intent.amount_cents,
      provider: "mercadopago",
      provider_payment_id: providerPaymentId,
      status,
    })
    .select("id")
    .single();

  if (insertError) {
    // Notificação concorrente gravou a mesma tentativa primeiro.
    if (insertError.code === "23505") return recordAttempt(supabase, intent, providerPaymentId, status);
    fail("inserir tentativa", insertError);
  }
  return inserted.id;
}

/** Idempotente: `event_addons.payment_id` é único. */
async function activateAddon(supabase: Service, paymentId: string, intent: PaymentRow) {
  const { error: addonError } = await supabase.from("event_addons").upsert(
    {
      event_id: intent.event_id,
      addon: intent.addon,
      people_limit: intent.addon === "scale" ? intent.people_limit : null,
      status: "active",
      payment_id: paymentId,
    },
    { onConflict: "payment_id", ignoreDuplicates: true },
  );
  if (addonError) fail("ativar add-on", addonError);

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("max_people")
    .eq("id", intent.event_id)
    .maybeSingle();
  if (eventError) fail("ler evento", eventError);
  if (!event) return;

  const maxPeople =
    intent.addon === "scale" && intent.people_limit
      ? Math.max(event.max_people, intent.people_limit)
      : event.max_people;

  const { error: updateError } = await supabase
    .from("events")
    .update({ is_paid: true, max_people: maxPeople })
    .eq("id", intent.event_id);
  if (updateError) fail("atualizar evento", updateError);
}

/**
 * Estorno/contestação: desativa o add-on daquele pagamento. Ninguém é
 * removido da lista — a lotação efetiva (menor entre max_people e o teto
 * contratado) só passa a bloquear novas confirmações.
 */
async function deactivateAddon(supabase: Service, paymentId: string, eventId: string) {
  const { error } = await supabase
    .from("event_addons")
    .update({ status: "cancelled" })
    .eq("payment_id", paymentId);
  if (error) fail("desativar add-on", error);

  const { count, error: countError } = await supabase
    .from("event_addons")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("status", "active");
  if (countError) fail("contar add-ons", countError);

  const { error: updateError } = await supabase
    .from("events")
    .update({ is_paid: (count ?? 0) > 0 })
    .eq("id", eventId);
  if (updateError) fail("atualizar is_paid", updateError);
}

export interface MercadoPagoPaymentSnapshot {
  id: string | number;
  status?: string;
  external_reference?: string | null;
  transaction_amount?: number;
  currency_id?: string;
}

export type ApplyOutcome =
  | "ignored_unknown_reference"
  | "ignored_checkout_not_found"
  | "ignored_other_checkout"
  | "recorded"
  | "activated"
  | "amount_mismatch"
  | "deactivated";

export async function applyPaymentNotification(
  supabase: Service,
  payment: MercadoPagoPaymentSnapshot,
): Promise<ApplyOutcome> {
  const checkoutId = String(payment.external_reference ?? "");
  if (!UUID_RE.test(checkoutId)) {
    console.error("[webhook] external_reference desconhecido no pagamento", payment.id);
    return "ignored_unknown_reference";
  }

  const { data: intent, error: intentError } = await supabase
    .from("payments")
    .select("*")
    .eq("id", checkoutId)
    .eq("checkout_id", checkoutId)
    .maybeSingle();
  if (intentError) fail("buscar intenção", intentError);
  if (!intent) {
    console.error("[webhook] checkout não encontrado para o pagamento", payment.id);
    return "ignored_checkout_not_found";
  }

  const status = mapPaymentStatus(payment.status);
  const paidCents = Math.round((payment.transaction_amount ?? 0) * 100);
  const amountMatches = payment.currency_id === "BRL" && paidCents === intent.amount_cents;

  const paymentId = await recordAttempt(supabase, intent, String(payment.id), status);
  if (!paymentId) return "ignored_other_checkout";

  if (status === "approved") {
    if (!amountMatches) {
      // Não libera; fica registrado para revisão manual.
      console.error("[webhook] valor/moeda divergente do checkout", {
        payment: payment.id,
        expected: intent.amount_cents,
        paid: paidCents,
        currency: payment.currency_id,
      });
      return "amount_mismatch";
    }
    await activateAddon(supabase, paymentId, intent);
    return "activated";
  }
  if (status === "refunded") {
    await deactivateAddon(supabase, paymentId, intent.event_id);
    return "deactivated";
  }
  return "recorded";
}
