import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Privacidade",
  description:
    "Como o Confirma Presença trata os dados de organizadores e convidados, os cookies de publicidade e os seus direitos pela LGPD.",
  path: "/privacidade",
  ogEyebrow: "Privacidade",
});

const UPDATED = "6 de dezembro de 2026";

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <p className="font-mono text-xs uppercase tracking-widest text-guava">Privacidade</p>
      <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Política de privacidade</h1>
      <p className="mt-3 text-xs text-ink-faint">Atualizada em {UPDATED}</p>

      <div className="prose mt-8">
        <p>
          Esta página explica quais dados o Confirma Presença usa, para quê, com quem eles são
          compartilhados e como você exerce seus direitos pela Lei Geral de Proteção de Dados
          (LGPD).
        </p>

        <h2>Dados de quem organiza</h2>
        <p>
          Para entrar, você usa sua conta Google; recebemos seu nome, e-mail e foto de perfil. Os
          dados dos eventos que você cria (título, data, local, descrição, imagem e lotação) ficam
          associados à sua conta e só você tem acesso a eles pelo painel.
        </p>

        <h2>Dados de quem é convidado</h2>
        <p>
          Ao confirmar presença, o convidado informa nome, a resposta e, se quiser, um contato
          (telefone ou e-mail), além do nome dos acompanhantes. Esses dados são visíveis apenas
          para quem organiza aquele evento e são usados para a lista de presença, para a
          credencial de entrada (QR) e para o contato do organizador sobre o evento.
        </p>

        <h2>Pagamentos</h2>
        <p>
          Compras de recursos extras são processadas pelo Mercado Pago. Os dados do cartão ou do
          Pix são informados diretamente ao Mercado Pago — o Confirma Presença não recebe nem
          guarda esses dados, só o resultado do pagamento e o valor.
        </p>

        <h2>Publicidade e cookies</h2>
        <p>
          Algumas páginas exibem anúncios do Google AdSense. O Google e seus parceiros podem usar
          cookies para mostrar anúncios com base em visitas anteriores a este e a outros sites.
          Você pode desativar a publicidade personalizada nas{" "}
          <a href="https://adssettings.google.com" rel="noopener noreferrer" target="_blank">
            configurações de anúncios do Google
          </a>{" "}
          e saber mais em{" "}
          <a
            href="https://policies.google.com/technologies/ads?hl=pt-BR"
            rel="noopener noreferrer"
            target="_blank"
          >
            como o Google usa dados em publicidade
          </a>
          . Eventos com o recurso de remoção de anúncios não exibem anúncios para os convidados.
        </p>
        <p>
          As estatísticas de visita deste site são coletadas sem cookies e sem identificar quem
          visita. O login do painel usa cookies essenciais de sessão, necessários para você
          continuar conectado.
        </p>

        <h2>Por quanto tempo guardamos</h2>
        <p>
          Os dados de um evento ficam disponíveis enquanto a conta de quem organiza existir.
          Quem organiza pode cancelar eventos e pedir a exclusão da conta e de todos os eventos
          a qualquer momento.
        </p>

        <h2>Seus direitos</h2>
        <p>
          Pela LGPD você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados.
          Convidados podem pedir diretamente a quem organizou o evento ou falar com a gente.
          Para qualquer pedido, use a página de <Link href="/contato">contato</Link>.
        </p>
      </div>
    </main>
  );
}
