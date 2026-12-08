import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { PAGINAS, slugPreCalculada } from "@/lib/calc-pages";

const STATIC_ROUTES = ["", "/precos", "/calculadoras", "/blog", "/sobre", "/contato", "/privacidade"];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.7,
  }));

  const postEntries: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updated),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // Calculadoras: a interativa e as pré-calculadas (só os N da lista).
  const calcEntries: MetadataRoute.Sitemap = Object.values(PAGINAS).flatMap((pagina) => [
    { url: `${SITE_URL}${pagina.caminho}`, changeFrequency: "monthly" as const, priority: 0.7 },
    ...pagina.ns.map((n) => ({
      url: `${SITE_URL}${pagina.caminho}/${slugPreCalculada(pagina, n)}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ]);

  return [...staticEntries, ...calcEntries, ...postEntries];
}
