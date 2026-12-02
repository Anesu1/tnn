import { ImageResponse } from "next/og"

import { client } from "@/sanity/lib/client"
import { CATEGORY_LABELS, REGIONS } from "@/lib/site/config"
import { LIVE_STORY } from "@/lib/site/news"

// TNN editorial graphic for stories without a photo, in the style of the reference
// design's editorial graphics: dark panel, red edge, place, headline and topic.
// A PNG, not an SVG: it is also the story's share image, and WhatsApp, Facebook and X
// don't show SVG link previews.

export const revalidate = 300

const WIDTH = 1200
const HEIGHT = 675

// Greedy word wrap; the last line gets an ellipsis if the headline doesn't fit
function wrap(text: string, maxChars: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ""
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (next.length <= maxChars || !line) {
      line = next
    } else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s,.;:]+$/, "")}…`
    return kept
  }
  return lines
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const story = await client.fetch<{ title: string; region?: string; categoryKey?: string; categoryTitle?: string } | null>(
    `*[_type == "newsItem" && slug.current == $slug && ${LIVE_STORY}][0]{title, region, "categoryKey": categories[0]->key, "categoryTitle": categories[0]->title}`,
    { slug },
  )
  if (!story) return new Response("Not found", { status: 404 })

  const place = REGIONS.find((r) => r.slug === story.region)?.title
  const topic = (story.categoryKey && CATEGORY_LABELS[story.categoryKey]) || story.categoryTitle || "News"

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#17251f", color: "#fff" }}>
        <div style={{ width: 24, height: "100%", background: "#ba2028" }} />
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "92px 85px 62px 61px",
          }}
        >
          <div style={{ fontSize: 28, letterSpacing: 5, color: "#e9b9a9" }}>
            {place ? `THE NARRATIVE NETWORK · ${place.toUpperCase()}` : "THE NARRATIVE NETWORK"}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 64, lineHeight: 1.2 }}>
            {wrap(story.title, 30, 4).map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
          <div style={{ fontSize: 28, color: "#c5cec7" }}>{`${topic.toUpperCase()} · EDITORIAL GRAPHIC`}</div>
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
    },
  )
}
