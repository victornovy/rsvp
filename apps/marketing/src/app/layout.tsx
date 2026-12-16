import type { Metadata } from "next";
import { fraunces, jakarta, plexMono } from "./fonts";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Analytics } from "@/components/Analytics";
import { JsonLd } from "@/components/JsonLd";
import { SITE_NAME, SITE_TAGLINE, SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import { buildMetadata } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...buildMetadata({
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    path: "/",
  }),
  // Sobrescreve o `title` string do buildMetadata por um template, para que
  // páginas filhas (ex: "Preços") virem "Preços — Confirma Presença" automaticamente.
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s — ${SITE_NAME}`,
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
};

const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${fraunces.variable} ${jakarta.variable} ${plexMono.variable}`}>
      {adsenseClient ? (
        <head>
          {/*
            Script do AdSense no <head> de todas as páginas, como o AdSense
            pede: ele procura o código na home para verificar o site e servir
            anúncios. Só carrega a biblioteca — anúncio só aparece onde há
            <AdSlot /> (blog, calculadoras). Mantenha os "Anúncios
            automáticos" DESLIGADOS no painel do AdSense, senão ele injeta
            anúncios na home/preços/contato (ver regra 15 do CLAUDE.md).
          */}
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
            crossOrigin="anonymous"
          />
        </head>
      ) : null}
      <body className="flex min-h-screen flex-col bg-paper font-sans text-ink antialiased">
        <JsonLd data={organizationJsonLd} />
        <Header />
        <div className="flex-1">{children}</div>
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
