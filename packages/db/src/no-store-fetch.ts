/**
 * `fetch` que nunca usa cache. O Next.js 14 guarda no Data Cache todo `fetch`
 * feito no servidor que não peça o contrário — inclusive os do supabase-js.
 * Páginas que não chamam `cookies()` (as públicas, com o service-role client)
 * passavam a servir para sempre a primeira leitura do banco: o convidado
 * confirmava e a página voltava "pendente", a credencial criava um QR novo a
 * cada visita, edições do evento não apareciam. Dado do banco é sempre lido
 * na hora.
 */
export const noStoreFetch: typeof fetch = (input, init) => {
  // `cache` é do fetch do navegador e do Next.js; os tipos do Node (lib
  // ES2022 deste pacote) não o declaram, mas o runtime do Next o respeita.
  const noStore: RequestInit & { cache: "no-store" } = { ...init, cache: "no-store" };
  return fetch(input, noStore);
};
