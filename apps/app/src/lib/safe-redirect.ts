/**
 * Validação de destinos de redirect vindos do usuário (`?redirectTo=`).
 *
 * Regra: só aceitamos caminhos relativos internos do próprio app. Qualquer
 * coisa que possa ser interpretada como outro host — `//evil.com`,
 * `/\evil.com`, `https://evil.com`, `@evil.com` (vira userinfo quando
 * concatenado com a origem), variantes com `\`, caracteres de controle ou
 * versões percent-encoded disso — cai no fallback.
 *
 * Função pura, sem dependências de servidor: pode ser usada em Route
 * Handlers, middleware, Server Components e Client Components.
 */

export const DEFAULT_REDIRECT_PATH = "/dashboard";

// Origem fictícia só para normalizar o caminho com o parser WHATWG; o
// resultado é sempre devolvido como caminho relativo.
const PLACEHOLDER_ORIGIN = "https://app.invalid";

// C0 (inclui \t \n \r), DEL e C1.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

function looksLikeInternalPath(value: string): boolean {
  return (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !CONTROL_CHARS.test(value)
  );
}

/**
 * Devolve `value` normalizado (pathname + search + hash) se for um caminho
 * interno seguro; senão, `fallback`.
 */
export function safeRedirectPath(
  value: string | null | undefined,
  fallback: string = DEFAULT_REDIRECT_PATH,
): string {
  if (!value || !looksLikeInternalPath(value)) return fallback;

  // Defesa extra contra versões percent-encoded (`/%2F%2Fevil.com`,
  // `/%5Cevil.com`): se a forma decodificada não passa na mesma regra,
  // recusa. Encoding inválido também é recusado.
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return fallback;
  }
  if (!looksLikeInternalPath(decoded)) return fallback;

  let url: URL;
  try {
    url = new URL(value, PLACEHOLDER_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== PLACEHOLDER_ORIGIN) return fallback;

  // A normalização de `..` pode produzir `//host` (ex.: `/a/../..//evil.com`),
  // que como caminho relativo seria protocol-relative.
  const path = `${url.pathname}${url.search}${url.hash}`;
  if (!looksLikeInternalPath(path)) return fallback;

  return path;
}

/**
 * Monta a URL absoluta de redirect dentro de `origin`. Sempre termina na
 * mesma origem — qualquer valor fora da regra vira `fallback`.
 */
export function safeRedirectUrl(
  value: string | null | undefined,
  origin: string,
  fallback: string = DEFAULT_REDIRECT_PATH,
): URL {
  const url = new URL(safeRedirectPath(value, fallback), origin);
  if (url.origin !== new URL(origin).origin) {
    return new URL(fallback, origin);
  }
  return url;
}
