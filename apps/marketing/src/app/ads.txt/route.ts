/**
 * ads.txt do domínio raiz (o AdSense também lê este arquivo para o
 * subdomínio do app). Gerado a partir de NEXT_PUBLIC_ADSENSE_CLIENT
 * ("ca-pub-123…" → "pub-123…"); sem a variável, 404.
 */
export const dynamic = "force-static";

export function GET() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
  const publisher = client.replace(/^ca-/, "");
  if (!/^pub-\d+$/.test(publisher)) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(`google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
