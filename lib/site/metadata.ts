import type { Metadata } from "next"

import { SITE_NAME, SITE_URL } from "./config"

// Search engines show about 160 characters of a description; cut at a word, not mid-word
export function trimDescription(text: string, max = 160) {
  const clean = text.replace(/\s+/g, " ").trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).replace(/[,;:.\s]+$/, "")}…`
}

// A summary written for a card can be too short for search results (under about 110 characters):
// it is then followed by the page's own text, so the description still says what the page holds
export function fullerDescription(summary: string | undefined, more: string | undefined, min = 110) {
  const first = (summary ?? "").replace(/\s+/g, " ").trim()
  const rest = (more ?? "").replace(/\s+/g, " ").trim()
  if (!first) return rest
  if (first.length >= min || !rest) return first
  if (rest.startsWith(first)) return rest
  return `${/[.!?…"”’]$/.test(first) ? first : `${first}.`} ${rest}`
}

// Page metadata in the reference's format: "<Title> | TNN", canonical URL and Open Graph tags
// A listing page goes into Google only once it has enough of its own content. Pages with one
// story and template text look like duplicates of each other ("Crawled - currently not indexed",
// "Google chose different canonical"). Readers can still open them, and links are still followed.
export const MIN_LISTING_ITEMS = 3
export const THIN_PAGE = { robots: { index: false, follow: true } } as const

// The RSS feed link in every page's <head>, so readers and crawlers can find it. A page's own
// `alternates` replaces the root layout's, so each page has to carry it (see pageMetadata).
export const FEED_ALTERNATE = { "application/rss+xml": [{ url: "/feed.xml", title: "TNN latest news" }] }

export function pageMetadata({
  title,
  description,
  path,
  image = `${SITE_URL}/assets/tnn-social.png`,
  type = "website",
}: {
  title: string
  description: string
  path: string
  image?: string
  type?: "website" | "article"
}): Metadata {
  const url = `${SITE_URL}${path}`
  return {
    // Search results show about 70 characters, so a long headline goes without the brand suffix
    title: { absolute: `${title} | TNN`.length <= 70 ? `${title} | TNN` : title },
    description: trimDescription(description),
    alternates: { canonical: path, types: FEED_ALTERNATE },
    openGraph: { title, description: trimDescription(description, 200), url, type, siteName: SITE_NAME, images: [image] },
    twitter: { card: "summary_large_image" },
  }
}
