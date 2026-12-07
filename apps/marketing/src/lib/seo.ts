import type { Metadata } from "next";
import { SITE_NAME, SITE_URL, ogImageUrl } from "./site";

interface PageSeoInput {
  title: string;
  /** Título do compartilhamento (OpenGraph/Twitter); padrão: `title`. */
  socialTitle?: string;
  description: string;
  path: string;
  ogEyebrow?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
}

/** Builds page-level Metadata (canonical, OpenGraph, Twitter) from a small, consistent input shape. */
export function buildMetadata({
  title,
  socialTitle = title,
  description,
  path,
  ogEyebrow,
  type = "website",
  publishedTime,
  modifiedTime,
  tags,
}: PageSeoInput): Metadata {
  const url = `${SITE_URL}${path}`;
  const image = ogImageUrl(socialTitle, ogEyebrow);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: socialTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: "pt_BR",
      type,
      images: [{ url: image, width: 1200, height: 630, alt: socialTitle }],
      ...(type === "article"
        ? {
            ...(publishedTime ? { publishedTime } : {}),
            ...(modifiedTime ? { modifiedTime } : {}),
            ...(tags?.length ? { tags } : {}),
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}
