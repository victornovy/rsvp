import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@rsvp/brand";
import { FLAT_ADDON_PRICES, FREE_PEOPLE_LIMIT, formatBRL } from "@rsvp/pricing";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Sobre",
  description:
    "Por que o Confirma Presença existe, como ele funciona do convite à portaria e o que é grátis: uma lista de convidados que já nasce pensando em quem fica na porta.",
  path: "/sobre",
  ogEyebrow: "Sobre",
});

const PASSOS = [
  {
    titulo: "Você cria o evento",
    texto:
      "Nome, data, local, uma imagem e a lotação. Em um minuto o evento tem um link próprio para mandar aos convidados.",
  },
  {
    titulo: "Os convidados confirmam pelo link",
    texto:
      "Sem baixar aplicativo e sem criar conta: a pessoa abre o link, diz se vai e informa os acompanhantes. A lotação é conferida a cada confirmação, então a lista nunca passa do limite.",
  },
  {
    titulo: "Cada confirmado recebe um QR",
    texto:
      "Quem confirmou ganha uma credencial individual com QR. Se a pessoa desistir, a credencial deixa de valer.",
  },
  {
    titulo: "A portaria valida pelo celular",
    texto:
      "Você gera um link de portaria e entrega a quem fica na porta. Basta apontar a câmera: o sistema mostra se o QR é válido e impede que o mesmo convite entre duas vezes.",
  },
];

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <p className="font-mono text-xs uppercase tracking-widest text-guava">Sobre</p>
      <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
        Confirmar presença é fácil. Garantir que só quem confirmou entre, não.
      </h1>

      <div className="mt-8 space-y-5 text-sm leading-relaxed text-ink-muted sm:text-base">
        <p>
          A maioria das ferramentas de RSVP para por aí: um formulário, uma planilha, e o
          resto fica por conta de quem organiza. Na hora da festa, a lista vira papel na mão
          de alguém na porta — fácil de furar, fácil de perder, difícil de conferir rápido.
        </p>
        <p>
          O Confirma Presença nasceu para resolver a parte que geralmente fica de fora: cada
          confirmação vira um QR individual, e quem está na porta valida com o celular em
          segundos. Sem planilha, sem papel, sem depender de reconhecer rosto.
        </p>
        <p>
          É uma ferramenta feita no Brasil, pensada para as festas que a gente conhece:
          aniversário, casamento, chá de bebê, formatura, 15 anos, churrasco da firma — eventos
          em que a lista é organizada pelo WhatsApp e a dúvida de sempre é quantas pessoas vão
          aparecer de verdade.
        </p>
      </div>

      <h2 className="mt-14 font-display text-2xl text-ink">Como funciona</h2>
      <ol className="mt-6 space-y-5">
        {PASSOS.map((passo, i) => (
          <li key={passo.titulo} className="flex gap-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-guava font-mono text-sm text-white">
              {i + 1}
            </span>
            <div>
              <h3 className="font-semibold text-ink">{passo.titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted sm:text-base">
                {passo.texto}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm leading-relaxed text-ink-muted sm:text-base">
        No painel você acompanha quem confirmou, quem recusou e quem já entrou, busca por nome e
        exporta a lista em planilha quando precisar passar para o buffet ou o cerimonial.
      </p>

      <h2 className="mt-14 font-display text-2xl text-ink">O que é grátis e o que é pago</h2>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink-muted sm:text-base">
        <p>
          O controle de entrada vem incluso em qualquer evento, mesmo no plano grátis, que
          aceita até {FREE_PEOPLE_LIMIT} pessoas por evento e mostra anúncios discretos. O
          essencial — confirmar e controlar quem entra — não tem cadeado.
        </p>
        <p>
          O que é pago são extras de conveniência, comprados por evento e sem assinatura: mais
          vagas para eventos maiores, página sem anúncios (
          {formatBRL(FLAT_ADDON_PRICES.remove_ads.amountCents)}) e convite pelo WhatsApp (
          {formatBRL(FLAT_ADDON_PRICES.whatsapp.amountCents)}), os dois já inclusos em qualquer
          pacote de vagas. Os valores estão todos na
          página de{" "}
          <Link href="/precos" className="text-guava underline underline-offset-2">
            preços
          </Link>
          , e o pagamento é processado pelo Mercado Pago.
        </p>
      </div>

      <h2 className="mt-14 font-display text-2xl text-ink">Além da ferramenta</h2>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink-muted sm:text-base">
        <p>
          Organizar um evento vai muito além da lista. Por isso mantemos um{" "}
          <Link href="/blog" className="text-guava underline underline-offset-2">
            blog
          </Link>{" "}
          com guias práticos — de como montar a lista de convidados a modelos de mensagem para
          pedir confirmação — e{" "}
          <Link href="/calculadoras" className="text-guava underline underline-offset-2">
            calculadoras
          </Link>{" "}
          gratuitas para estimar carne, bebida, salgados e quantos convidados devem aparecer de
          fato. Tudo aberto, sem cadastro.
        </p>
      </div>

      <h2 className="mt-14 font-display text-2xl text-ink">Seus dados</h2>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink-muted sm:text-base">
        <p>
          Os dados de um evento são do organizador, e os de cada convidado servem só para a
          confirmação daquele evento. Explicamos o que é coletado, para quê e quais são os seus
          direitos pela LGPD na{" "}
          <Link href="/privacidade" className="text-guava underline underline-offset-2">
            política de privacidade
          </Link>
          .
        </p>
        <p>
          Dúvidas, sugestões ou parcerias:{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-guava underline underline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>{" "}
          ou pela página de{" "}
          <Link href="/contato" className="text-guava underline underline-offset-2">
            contato
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
