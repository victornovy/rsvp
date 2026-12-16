import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_NAME, CONTACT_EMAIL } from "@rsvp/brand";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Contato",
  description:
    `Fale com o ${BRAND_NAME}: dúvidas sobre confirmação de presença e lista de convidados, ` +
    "suporte com o seu evento ou parcerias. Respondemos por e-mail.",
  path: "/contato",
  ogEyebrow: "Contato",
});

const ASSUNTOS = [
  {
    titulo: "Ajuda com um evento",
    texto:
      "Mande o nome do evento, a data e o que aconteceu (de preferência com um print). Se for sobre um convidado, diga o nome que ele usou para confirmar. Nunca pedimos sua senha.",
  },
  {
    titulo: "Pagamentos",
    texto:
      "Informe o e-mail da conta, o evento e, se tiver, o número da operação no Mercado Pago. Assim conseguimos localizar a compra rapidamente.",
  },
  {
    titulo: "Privacidade e seus dados",
    texto:
      "Pedidos de acesso, correção ou exclusão de dados pela LGPD também são feitos por este e-mail. Organizador ou convidado, é só dizer a qual evento o pedido se refere.",
  },
  {
    titulo: "Sugestões e parcerias",
    texto:
      "Cerimonialistas, buffets, casas de festa e quem organiza eventos com frequência: conte como você trabalha e o que faria diferença no seu dia a dia.",
  },
];

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <p className="font-mono text-xs uppercase tracking-widest text-guava">Contato</p>
      <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Fale com a gente</h1>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted sm:text-base">
        Dúvida sobre um evento, sugestão de recurso, ou algo não funcionou como esperado —
        manda um e-mail que a gente responde. O atendimento é por e-mail, em português, e cada
        mensagem é lida por uma pessoa.
      </p>

      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className="mt-6 inline-flex items-center justify-center rounded-full bg-guava px-6 py-3 text-sm font-semibold text-white transition hover:bg-guava-dark"
      >
        {CONTACT_EMAIL}
      </a>

      <h2 className="mt-14 font-display text-2xl text-ink">Para agilizar a resposta</h2>
      <dl className="mt-6 space-y-6">
        {ASSUNTOS.map((assunto) => (
          <div key={assunto.titulo}>
            <dt className="font-semibold text-ink">{assunto.titulo}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-ink-muted sm:text-base">
              {assunto.texto}
            </dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-14 font-display text-2xl text-ink">Talvez a resposta já esteja aqui</h2>
      <ul className="mt-6 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-muted sm:text-base">
        <li>
          Quanto custa e o que vem no plano grátis:{" "}
          <Link href="/precos" className="text-guava underline underline-offset-2">
            preços
          </Link>
          .
        </li>
        <li>
          Como montar a lista, pedir confirmação e organizar a portaria:{" "}
          <Link href="/blog" className="text-guava underline underline-offset-2">
            blog
          </Link>
          .
        </li>
        <li>
          Quanta comida e bebida comprar para o número de confirmados:{" "}
          <Link href="/calculadoras" className="text-guava underline underline-offset-2">
            calculadoras
          </Link>
          .
        </li>
        <li>
          Quais dados guardamos e como pedir a exclusão:{" "}
          <Link href="/privacidade" className="text-guava underline underline-offset-2">
            política de privacidade
          </Link>
          .
        </li>
      </ul>
    </main>
  );
}
