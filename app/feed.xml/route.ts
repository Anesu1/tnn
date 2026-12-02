import { SITE_NAME, SITE_URL } from "@/lib/site/config"
import { getStories, imageSources, storyUrl } from "@/lib/site/news"

// RSS feed of the latest stories, matching the reference design's /feed.xml. Each item carries
// its author, section and image, which news readers, aggregators and AI tools use.
export const revalidate = 300

const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!)

export async function GET() {
  const stories = await getStories("archived != true", 30)
  const items = stories
    .map((story) => {
      const link = storyUrl(story.slug, true)
      const image = imageSources(story.image).large
      const imageUrl = image.startsWith("http") ? image : `${SITE_URL}${image}`
      const type = story.image.graphic ? "image/png" : "image/webp"
      return [
        `<item>`,
        `<title>${escapeXml(story.title)}</title>`,
        `<link>${link}</link>`,
        `<guid isPermaLink="true">${link}</guid>`,
        `<pubDate>${new Date(story.publishedAt).toUTCString()}</pubDate>`,
        `<dc:creator>${escapeXml(story.author?.name ?? "TNN Newsroom")}</dc:creator>`,
        story.categoryLabel ? `<category>${escapeXml(story.categoryLabel)}</category>` : "",
        `<description>${escapeXml(story.summary)}</description>`,
        `<media:content url="${escapeXml(imageUrl)}" medium="image" type="${type}"/>`,
        `</item>`,
      ].join("")
    })
    .join("")

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">`,
    `<channel>`,
    `<title>${SITE_NAME}</title>`,
    `<link>${SITE_URL}</link>`,
    `<atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>`,
    `<description>Latest news from Zimbabwe, Africa and the world from The Narrative Network</description>`,
    `<language>en</language>`,
    stories[0] ? `<lastBuildDate>${new Date(stories[0].updatedAt).toUTCString()}</lastBuildDate>` : "",
    items,
    `</channel></rss>`,
  ].join("")

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  })
}
