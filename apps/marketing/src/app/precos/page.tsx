import type { Metadata } from "next";
import { CtaButton } from "@/components/CtaButton";
import { buildMetadata } from "@/lib/seo";
import { APP_URL } from "@/lib/site";
import { SCALE_TIERS, FLAT_ADDON_PRICES, FREE_PEOPLE_LIMIT, formatBRL } from "@rsvp/pricing";

export const metadata: Metadata = buildMetadata({
  title: "Preços",
  description:
    `Grátis até ${FREE_PEOPLE_LIMIT} convidados, com anti-penetra incluso. Extras por evento, com pagamento único: mais convidados, página sem anúncios e convite pelo WhatsApp.`,
  path: "/precos",
  ogEyebrow: "Preços",
});

const ADDONS = [
  {
    key: "remove_ads",
    title: FLAT_ADDON_PRICES.remove_ads.label,
    price: formatBRL(FLAT_ADDON_PRICES.remove_ads.amountCents),
    body: "Página do convidado sem anúncios — e o seu painel também, até a data do evento.",
  },
  {
    key: "whatsapp",
    title: FLAT_ADDON_PRICES.whatsapp.label,
    price: formatBRL(FLAT_ADDON_PRICES.whatsapp.amountCents),
    body: "Mande o link (ou o QR de entrada) de cada convidado pelo WhatsApp, com a mensagem pronta.",
  },
];

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-16 sm:py-24">
      <div className="text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-guava">Preços</p>
        <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
          Grátis pra começar. Pago só o que você precisar.
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm text-ink-muted">
          Sem assinatura mensal: cada extra é um pagamento único, por evento. O controle de
          entrada com QR vem incluso em todos os planos.
        </p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
        <div className="rounded-card border-2 border-guava bg-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-guava">Free</p>
          <p className="mt-2 font-display text-3xl text-ink">R$ 0</p>
          <ul className="mt-5 space-y-2.5 text-sm text-ink-muted">
            <li>✓ Até {FREE_PEOPLE_LIMIT} convidados por evento</li>
            <li>✓ Anti-penetra incluso (QR + validação na porta)</li>
            <li>✓ Painel com busca, filtros e exportação em CSV</li>
            <li>· Exibe anúncios na página pública do evento</li>
          </ul>
          <CtaButton
            href={`${APP_URL}/login`}
            className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-guava px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-guava-dark"
            eventName="cta_pricing_free"
          >
            Criar evento grátis
          </CtaButton>
        </div>

        <div className="rounded-card border border-line bg-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
            Mais convidados
          </p>
          <p className="mt-2 font-display text-lg text-ink">Pacotes de vagas, por evento</p>
          <ul className="mt-5 space-y-2.5 text-sm text-ink-muted">
            {SCALE_TIERS.map((tier) => (
              <li key={tier.peopleLimit} className="flex items-center justify-between">
                <span>até {tier.peopleLimit} pessoas</span>
                <span className="font-mono text-ink">{formatBRL(tier.amountCents)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink-muted">
            ✓ Todo pacote inclui página sem anúncios e convite pelo WhatsApp
          </p>
          <p className="mt-2 text-xs text-ink-faint">
            Escolha ao criar o evento ou depois, pelo painel, quando a lista crescer. Trocou
            por um pacote maior? Você paga só a diferença.
          </p>
        </div>
      </div>

      <p className="mt-10 text-center text-sm text-ink-muted">
        Ficou no plano grátis? Os extras também são vendidos avulsos:
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        {ADDONS.map((addon) => (
          <div key={addon.key} className="rounded-2xl border border-line bg-card p-5">
            <div className="flex items-baseline justify-between">
              <p className="font-display text-base text-ink">{addon.title}</p>
              <span className="font-mono text-sm text-guava">{addon.price}</span>
            </div>
            <p className="mt-2 text-sm text-ink-muted">{addon.body}</p>
          </div>
        ))}
      </div>

      <p className="mt-10 text-center text-xs text-ink-faint">
        Pagamento por Pix ou cartão, processado pelo Mercado Pago. Se o pagamento não for
        concluído, nada muda no seu evento.
      </p>
    </main>
  );
}
