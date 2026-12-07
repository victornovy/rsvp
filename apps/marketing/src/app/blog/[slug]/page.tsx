import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getAllPosts, getPostBySlug, getRelatedPosts, splitBeforeSection } from "@/lib/blog";
import { buildMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { AdSlot } from "@/components/AdSlot";
import { CtaButton } from "@/components/CtaButton";
import { APP_URL, SITE_NAME, SITE_URL, ogImageUrl } from "@/lib/site";
import { FREE_PEOPLE_LIMIT } from "@rsvp/pricing";

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const post = getPostBySlug(params.slug);
  if (!post) return {};

  return buildMetadata({
    title: post.seoTitle,
    socialTitle: post.title,
    description: post.description,
    path: `/blog/${post.slug}`,
    ogEyebrow: "Blog",
    type: "article",
    publishedTime: post.date,
    modifiedTime: post.updated,
    tags: post.tags,
  });
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(iso));
}

/** Anúncio no meio do texto: antes da 3ª seção, se o post tiver. */
const AD_BEFORE_SECTION = 2;

export default function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = getPostBySlug(params.slug);
  if (!post) notFound();

  const url = `${SITE_URL}/blog/${post.slug}`;
  const related = getRelatedPosts(post);
  const { before, after } = splitBeforeSection(post.html, AD_BEFORE_SECTION);

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.updated,
    inLanguage: "pt-BR",
    keywords: post.tags.join(", "),
    image: ogImageUrl(post.title, "Blog"),
    url,
    mainEntityOfPage: url,
    author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <JsonLd data={articleJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <nav aria-label="Navegação" className="text-sm font-medium text-ink-muted">
        <Link href="/blog" className="hover:text-ink">
          ← Blog
        </Link>
      </nav>

      <article className="mt-6">
        <header>
          <p className="text-xs text-ink-faint">
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            {post.updated !== post.date && (
              <>
                {" "}
                · atualizado em <time dateTime={post.updated}>{formatDate(post.updated)}</time>
              </>
            )}
            {" "}· {post.readingMinutes} min de leitura
          </p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">{post.title}</h1>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">{post.description}</p>
        </header>

        <div className="prose mt-8" dangerouslySetInnerHTML={{ __html: before }} />
        {after && (
          <>
            <AdSlot />
            <div className="prose" dangerouslySetInnerHTML={{ __html: after }} />
          </>
        )}
      </article>

      <section className="mt-12 rounded-card bg-plum p-6 text-center sm:p-8">
        <p className="font-display text-xl text-white sm:text-2xl">
          Confirmação de presença e entrada com QR, num link só.
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm text-white/70">
          Grátis até {FREE_PEOPLE_LIMIT} convidados, com controle de acesso incluso.
        </p>
        <CtaButton
          href={`${APP_URL}/login`}
          eventName="cta_blog_post"
          className="mt-5 inline-flex items-center justify-center rounded-full bg-guava px-6 py-3 text-sm font-semibold text-white transition hover:bg-guava-dark"
        >
          Criar evento grátis
        </CtaButton>
      </section>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-xl text-ink">Continue lendo</h2>
          <ul className="mt-4 divide-y divide-line">
            {related.map((item) => (
              <li key={item.slug} className="py-4">
                <Link href={`/blog/${item.slug}`} className="group block">
                  <p className="font-display text-base text-ink transition group-hover:text-guava">
                    {item.title}
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">{item.description}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AdSlot className="mt-12" />
    </main>
  );
}
