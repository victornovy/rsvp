/**
 * Só redirecionamos o organizador para páginas de pagamento do próprio
 * Mercado Pago. Usado no servidor (ao receber o link da API) e no client
 * (antes do `window.location.assign`), para que uma resposta adulterada
 * nunca leve a pessoa a um domínio de terceiros.
 */
const ALLOWED_HOSTS = ["mercadopago.com.br", "mercadopago.com"];

export function isMercadoPagoCheckoutUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  return ALLOWED_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
}
