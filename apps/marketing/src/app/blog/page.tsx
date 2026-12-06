import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { buildMetadata } from "@/lib/seo";
import { getAllPosts } from "@/lib/blog";
import { AdSlot } from "@/components/AdSlot";

export const metadata: Metadata = buildMetadata({
  title: "Blog",
  description:
    "Guias práticos de confirmação de presença, lista de convidados, modelos de mensagem e controle de entrada para casamento, aniversário, formatura e eventos corporativos.",
  path: "/blog",
  ogEyebrow: "Blog",
});

/** Um anúncio depois deste número de posts (se houver mais posts depois). */
const AD_AFTER = 3;

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(iso));
}

export default function BlogIndexPage() {
  const posts = getAllPosts();
  const showAds = Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT);

  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <p className="font-mono text-xs uppercase tracking-widest text-guava">Blog</p>
      <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
        Guias para organizar a lista e a entrada do seu evento
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted sm:text-base">
        Do convite à porta: como pedir confirmação, quanto prever de convidados, que mensagem
        mandar e como controlar quem entra.
      </p>

      <ul className="mt-10 divide-y divide-line">
        {posts.map((post, index) => (
          <Fragment key={post.slug}>
            <li className="py-6 first:pt-0">
              <Link href={`/blog/${post.slug}`} className="group block">
                <p className="text-xs text-ink-faint">
                  <time dateTime={post.date}>{formatDate(post.date)}</time> ·{" "}
                  {post.readingMinutes} min de leitura
                </p>
                <h2 className="mt-1 font-display text-xl text-ink transition group-hover:text-guava">
                  {post.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{post.description}</p>
              </Link>
            </li>
            {showAds && index === AD_AFTER - 1 && posts.length > AD_AFTER && (
              <li className="py-2">
                <AdSlot className="my-4" />
              </li>
            )}
          </Fragment>
        ))}
      </ul>
    </main>
  );
}
