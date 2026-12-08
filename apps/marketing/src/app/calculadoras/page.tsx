import Link from "next/link";
import { calcularEstado, estadoPadrao } from "@rsvp/calc";
import { buildMetadata } from "@/lib/seo";
import { PAGINAS } from "@/lib/calc-pages";
import { JsonLd } from "@/components/JsonLd";
import { AdSlot } from "@/components/AdSlot";
import { CtaButton } from "@/components/CtaButton";
import { RelatedPosts } from "@/components/calc/RelatedPosts";
import { APP_URL, SITE_URL } from "@/lib/site";

export const metadata = buildMetadata({
  title: "Calculadoras para organizar festas",
  socialTitle: "Calculadoras grátis para organizar sua festa",
  description:
    "Quanto de carne no churrasco, quantos salgados na festa infantil, quanta bebida, quantos convidados vão e quantas fraldas de cada tamanho: calculadoras grátis com lista de compras.",
  path: "/calculadoras",
  ogEyebrow: "Calculadoras",
});

/** Ordem de exibição no hub: as mais buscadas primeiro. */
const ORDEM = ["churrasco", "festa-infantil", "bebidas", "comparecimento", "casamento", "cha-de-fraldas"] as const;

export default function CalculadorasPage() {
  const cartoes = ORDEM.map((tipo) => {
    const pagina = PAGINAS[tipo];
    return { pagina, exemplo: calcularEstado(estadoPadrao(tipo, pagina.nPadrao)).destaque };
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Calculadoras", item: `${SITE_URL}/calculadoras` },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: cartoes.map(({ pagina }, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: pagina.h1(),
            url: `${SITE_URL}${pagina.caminho}`,
          })),
        }}
      />

      <nav aria-label="Você está em" className="text-sm text-ink-muted">
        <Link href="/" className="hover:text-ink">
          Início
        </Link>{" "}
        <span aria-hidden>›</span> <span className="text-ink">Calculadoras</span>
      </nav>

      <header className="mt-6">
        <p className="font-mono text-xs uppercase tracking-widest text-guava">Calculadoras grátis</p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
          Quanto comprar para a sua festa?
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-muted">
          Carne do churrasco, salgados da festa infantil, bebida, gelo, buffet do casamento e fraldas
          do chá: diga quantas pessoas vão e receba a lista de compras com quantidades e custo
          estimado. E antes de comprar, descubra quantos convidados realmente devem aparecer.
        </p>
      </header>

      <ul className="mt-10 grid gap-3 sm:grid-cols-2">
        {cartoes.map(({ pagina, exemplo }) => (
          <li key={pagina.tipo}>
            <Link
              href={pagina.caminho}
              className="flex h-full flex-col rounded-card border border-line bg-card p-5 transition hover:border-guava"
            >
              <span className="font-display text-lg text-ink">{pagina.h1()}</span>
              <span className="mt-1.5 text-sm text-ink-muted">{pagina.resumo}</span>
              <span className="mt-3 font-mono text-xs text-guava-dark">Ex.: {exemplo}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-12 rounded-card bg-plum p-6 text-center sm:p-8">
        <p className="font-display text-xl text-white sm:text-2xl">Calcule para quem confirmou, não para quem foi convidado.</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-white/70">
          Crie a lista de confirmação do seu evento e compre na medida certa.
        </p>
        <CtaButton
          href={`${APP_URL}/login`}
          eventName="cta_calc_hub"
          className="mt-5 inline-flex items-center justify-center rounded-full bg-guava px-6 py-3 text-sm font-semibold text-white transition hover:bg-guava-dark"
        >
          Criar lista de confirmação
        </CtaButton>
      </section>

      <div className="mt-12">
        <RelatedPosts tipo="hub" />
      </div>

      <AdSlot className="mt-12" />

    </main>
  );
}
