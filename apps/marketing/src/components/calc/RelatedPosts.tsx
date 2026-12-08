import type { CalcTipo } from "@rsvp/calc";
import { getAllPosts } from "@/lib/blog";
import { CALC_POSTS } from "@/content/calc-posts";
import { TrackedLink } from "./TrackedLink";

/** 2–3 posts do blog ligados à calculadora (content/calc-posts.ts). */
export function RelatedPosts({ tipo, limite = 3 }: { tipo: CalcTipo | "hub"; limite?: number }) {
  const publicados = new Map(getAllPosts().map((p) => [p.slug, p]));
  const posts = CALC_POSTS[tipo]
    .map((slug) => publicados.get(slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, limite);
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="leia-tambem" className="print:hidden">
      <h2 id="leia-tambem" className="font-display text-2xl text-ink">
        Leia também
      </h2>
      <ul className="mt-4 divide-y divide-line">
        {posts.map((post) => (
          <li key={post.slug} className="py-4">
            <TrackedLink
              href={`/blog/${post.slug}`}
              evento="calc_related_post_click"
              props={{ tipo, slug: post.slug }}
              className="group block"
            >
              <p className="font-display text-base text-ink transition group-hover:text-guava">{post.title}</p>
              <p className="mt-1 text-sm text-ink-muted">{post.description}</p>
            </TrackedLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
