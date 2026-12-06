import { MercadoPagoConfig, Preference, Payment } from "mercadopago";
import { isMercadoPagoCheckoutUrl } from "@/lib/checkout-url";

function getConfig() {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado.");
  }
  return new MercadoPagoConfig({ accessToken });
}

export interface CreateCheckoutPreferenceInput {
  title: string;
  amountCents: number;
  /** Id da linha de intenção em `payments` — vira o `external_reference`. */
  checkoutId: string;
  addon: string;
  returnUrl: string;
  notificationUrl: string;
}

/**
 * Cria uma preferência do Checkout Pro e devolve a URL de pagamento.
 *
 * O `external_reference` é só o id da intenção em `payments`: evento,
 * add-on, pacote e valor são lidos de lá pelo webhook, nunca do que volta
 * do Mercado Pago.
 */
export async function createCheckoutPreference(input: CreateCheckoutPreferenceInput) {
  const preference = new Preference(getConfig());

  // source_news=webhooks: só notificações no formato "webhooks", que são as
  // assinadas com x-signature (o formato antigo, IPN, não tem assinatura e
  // seria recusado pelo nosso endpoint).
  const notificationUrl = new URL(input.notificationUrl);
  notificationUrl.searchParams.set("source_news", "webhooks");

  const result = await preference.create({
    body: {
      items: [
        {
          id: input.addon,
          title: input.title,
          quantity: 1,
          currency_id: "BRL",
          unit_price: input.amountCents / 100,
        },
      ],
      external_reference: input.checkoutId,
      notification_url: notificationUrl.toString(),
      back_urls: {
        success: input.returnUrl,
        pending: input.returnUrl,
        failure: input.returnUrl,
      },
      auto_return: "approved",
    },
  });

  if (!result.init_point || !isMercadoPagoCheckoutUrl(result.init_point)) {
    throw new Error("Mercado Pago não retornou um link de pagamento válido.");
  }

  return { initPoint: result.init_point, preferenceId: result.id ?? null };
}

/** Fetches the authoritative payment record from Mercado Pago's API — never trust the webhook payload alone. */
export async function fetchMercadoPagoPayment(paymentId: string) {
  const payment = new Payment(getConfig());
  return payment.get({ id: paymentId });
}
