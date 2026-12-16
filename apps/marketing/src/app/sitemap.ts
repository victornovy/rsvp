import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { PAGINAS } from "@/lib/calc-pages";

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

  // Só as calculadoras principais: as pré-calculadas (`para-N-…`) são
  // noindex (texto quase igual ao da principal — ver `calcMetadata`).
  const calcEntries: MetadataRoute.Sitemap = Object.values(PAGINAS).map((pagina) => ({
    url: `${SITE_URL}${pagina.caminho}`,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticEntries, ...calcEntries, ...postEntries];
}
