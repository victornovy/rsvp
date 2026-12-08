import { NextResponse } from "next/server";
import { WebhookSignatureValidator } from "mercadopago";
import { createSupabaseServiceClient } from "@rsvp/db";
import { fetchMercadoPagoPayment } from "@/lib/mercadopago";
import { applyPaymentNotification } from "@/lib/payment-notifications";

/**
 * Notificações do Mercado Pago (Checkout Pro, formato "webhooks").
 *
 * Autenticidade: 1) a assinatura `x-signature` é obrigatória (sem
 * MERCADOPAGO_WEBHOOK_SECRET configurado, nada é processado); 2) o
 * pagamento é sempre rebuscado na API do Mercado Pago com o nosso token;
 * 3) evento, add-on, pacote e valor vêm da intenção gravada no checkout
 * (`external_reference` = id dela), e o valor/moeda pagos precisam bater
 * com ela para liberar.
 *
 * Respostas: 200 para o que foi processado ou deve ser ignorado; 5xx para
 * falhas transitórias, para o Mercado Pago tentar de novo (tudo aqui é
 * idempotente).
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const body = await request.json().catch(() => null);

  const topic = body?.type ?? body?.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const dataId = url.searchParams.get("data.id") ?? body?.data?.id ?? url.searchParams.get("id");

  if (topic !== "payment" || !dataId) {
    return NextResponse.json({ received: true });
  }

  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhook] MERCADOPAGO_WEBHOOK_SECRET não configurado — notificação recusada.");
    return NextResponse.json({ error: "not configured" }, { status: 503 });
  }

  try {
    WebhookSignatureValidator.validate({
      xSignature: request.headers.get("x-signature"),
      xRequestId: request.headers.get("x-request-id"),
      dataId: String(dataId),
      secret,
    });
  } catch (err) {
    console.error("[webhook] assinatura inválida:", err instanceof Error ? err.message : "erro desconhecido");
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const lookup = await fetchMercadoPagoPayment(String(dataId)).then(
    (payment) => ({ payment, status: 200 }),
    (err: unknown) => ({ payment: null, status: mercadoPagoErrorStatus(err), err }),
  );

  if (!lookup.payment) {
    // Pagamento que não existe na nossa conta (404) ou id inválido (400): é
    // o caso da "notificação de teste" do painel do Mercado Pago, que manda
    // um id fictício. Não há o que liberar; tentar de novo não muda nada.
    if (lookup.status === 400 || lookup.status === 404) {
      console.warn(`[webhook] pagamento ${String(dataId)} não encontrado (${lookup.status}) — ignorado.`);
      return NextResponse.json({ received: true });
    }
    // Credencial errada (401/403), erro do Mercado Pago ou de rede: 502 para
    // o Mercado Pago reenviar depois.
    console.error(`[webhook] falha ao consultar pagamento (${lookup.status ?? "sem status"}):`, describeError(lookup.err));
    return NextResponse.json({ error: "payment lookup failed" }, { status: 502 });
  }
  const payment = lookup.payment;
  if (payment.id === undefined) {
    return NextResponse.json({ received: true });
  }

  try {
    await applyPaymentNotification(createSupabaseServiceClient(), {
      id: payment.id,
      status: payment.status,
      external_reference: payment.external_reference,
      transaction_amount: payment.transaction_amount,
      currency_id: payment.currency_id,
    });
  } catch (err) {
    console.error("[webhook]", err instanceof Error ? err.message : "erro desconhecido");
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

/** O SDK do Mercado Pago lança o corpo JSON do erro (`{ status, message }`), não um `Error`. */
function mercadoPagoErrorStatus(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "status" in err && typeof err.status === "number") {
    return err.status;
  }
  return undefined;
}

function describeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err && typeof err.message === "string") {
    return err.message;
  }
  return "erro desconhecido";
}
