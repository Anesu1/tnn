import { REGIONS, SECTIONS, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site/config"
import { getStories, storyUrl } from "@/lib/site/news"

// /llms.txt (llmstxt.org): a plain-text guide to the site for AI assistants and answer engines:
// what TNN is, where its sections, policies and feeds are, and the latest stories.
export const revalidate = 300

const line = (text: string) => text.replace(/\s+/g, " ").trim()

export async function GET() {
  const stories = await getStories("archived != true", 25)
  const text = [
    `# ${SITE_NAME} (TNN)`,
    "",
    `> ${SITE_DESCRIPTION} Zimbabwe rooted, Africa focused: politics, business, health, education, communities, sport and culture.`,
    "",
    "Quote and link to the story page. Each story shows its author, publish time (Harare time, CAT) and any substantial update.",
    "",
    "## Sections",
    ...SECTIONS.map((s) => `- [${s.title}](${SITE_URL}/category/${s.slug}): ${s.about}`),
    "",
    "## Regions",
    ...REGIONS.map((r) => `- [${r.title}](${SITE_URL}/region/${r.slug}): ${r.about}`),
    "",
    "## About TNN",
    `- [About](${SITE_URL}/about)`,
    `- [Editorial standards](${SITE_URL}/editorial-standards)`,
    `- [Corrections](${SITE_URL}/corrections)`,
    `- [Our reporters](${SITE_URL}/authors)`,
    `- [Contact](${SITE_URL}/contact)`,
    "",
    "## Feeds",
    `- [RSS: latest stories](${SITE_URL}/feed.xml)`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    `- [News sitemap: last two days](${SITE_URL}/news-sitemap.xml)`,
    "",
    "## Latest stories",
    ...stories.map((s) => `- [${line(s.title)}](${storyUrl(s.slug, true)}): ${line(s.summary)}`),
    "",
  ].join("\n")

  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
  })
}
