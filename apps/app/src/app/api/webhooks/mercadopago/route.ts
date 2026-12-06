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

  const payment = await fetchMercadoPagoPayment(String(dataId)).catch((err) => {
    console.error("[webhook] falha ao consultar pagamento:", err instanceof Error ? err.message : "erro desconhecido");
    return null;
  });

  if (!payment) {
    return NextResponse.json({ error: "payment lookup failed" }, { status: 502 });
  }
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
