import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { Marked } from "marked";
import { SITE_URL } from "./site";

const BLOG_DIR = path.join(process.cwd(), "content", "blog");
const WORDS_PER_MINUTE = 200;
/**
 * Limite do `<title>` de um post. O layout acrescenta " — Confirma Presença"
 * (20 caracteres) e o Google corta por volta de 60 nos resultados.
 */
export const SEO_TITLE_MAX = 40;

/**
 * Markdown dos posts. Link para outro site (ex.: lista de presentes) abre em
 * nova aba, para o leitor não perder o post; links internos seguem normais.
 */
const markdown = new Marked({
  renderer: {
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const attr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
      const titleAttr = title ? ` title="${attr(title)}"` : "";
      const external = /^https?:\/\//.test(href) && !href.startsWith(SITE_URL);
      const extra = external ? ' target="_blank" rel="noopener"' : "";
      return `<a href="${attr(href)}"${titleAttr}${extra}>${text}</a>`;
    },
  },
});

export interface BlogPostMeta {
  slug: string;
  title: string;
  /**
   * Título curto para o `<title>` (resultado de busca). Opcional no
   * frontmatter: sem ele vale `title`. O `title` completo continua no h1,
   * no compartilhamento e no JSON-LD.
   */
  seoTitle: string;
  description: string;
  /** Data de publicação (ISO, AAAA-MM-DD). */
  date: string;
  /** Última revisão relevante do texto; igual a `date` se nunca mudou. */
  updated: string;
  tags: string[];
  readingMinutes: number;
}

export interface BlogPost extends BlogPostMeta {
  html: string;
}

function readSlugs(): string[] {
  if (!fs.existsSync(BLOG_DIR)) return [];
  return fs
    .readdirSync(BLOG_DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.replace(/\.md$/, ""));
}

function readPost(slug: string): { meta: BlogPostMeta; content: string } {
  const raw = fs.readFileSync(path.join(BLOG_DIR, `${slug}.md`), "utf8");
  const { data, content } = matter(raw);
  const date = String(data.date ?? new Date().toISOString().slice(0, 10));
  const words = content.split(/\s+/).filter(Boolean).length;
  const title = String(data.title ?? slug);
  const seoTitle = String(data.seoTitle ?? title);
  if (seoTitle.length > SEO_TITLE_MAX) {
    throw new Error(
      `Post "${slug}": título para busca com ${seoTitle.length} caracteres (máx. ${SEO_TITLE_MAX}). ` +
        "Adicione um `seoTitle` mais curto no frontmatter.",
    );
  }
  return {
    meta: {
      slug,
      title,
      seoTitle,
      description: String(data.description ?? ""),
      date,
      updated: String(data.updated ?? date),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      readingMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    },
    content,
  };
}

export function getAllPosts(): BlogPostMeta[] {
  return readSlugs()
    .map((slug) => readPost(slug).meta)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPostBySlug(slug: string): BlogPost | null {
  if (!readSlugs().includes(slug)) return null;
  const { meta, content } = readPost(slug);
  return { ...meta, html: markdown.parse(content, { async: false }) as string };
}

/** Posts com mais tags em comum primeiro; empate, os mais recentes. */
export function getRelatedPosts(post: BlogPostMeta, limit = 3): BlogPostMeta[] {
  return getAllPosts()
    .filter((other) => other.slug !== post.slug)
    .map((other) => ({
      other,
      shared: other.tags.filter((tag) => post.tags.includes(tag)).length,
    }))
    .sort((a, b) => b.shared - a.shared || (a.other.date < b.other.date ? 1 : -1))
    .slice(0, limit)
    .map(({ other }) => other);
}

/**
 * Divide o HTML do post antes da seção (`<h2>`) de número `sectionIndex`
 * (0 = primeira), para inserir um anúncio no meio do texto sem quebrar
 * nenhum bloco. Posts curtos voltam inteiros em `before`.
 */
export function splitBeforeSection(html: string, sectionIndex: number): { before: string; after: string } {
  let position = -1;
  for (let i = 0; i <= sectionIndex; i += 1) {
    position = html.indexOf("<h2", position + 1);
    if (position === -1) return { before: html, after: "" };
  }
  return { before: html.slice(0, position), after: html.slice(position) };
}
