import { CATEGORY_LABELS, formatDate, REGIONS } from "@/lib/site/config"
import { IMAGE_FIELDS, imageAt, LIVE_STORY, storyUrl, toStoryImage, type RawImage } from "@/lib/site/news"
import { client } from "@/sanity/lib/client"

// Search index for /search, in the same shape as the reference design's stories.json
export const revalidate = 60

type Row = {
  title: string
  slug: string
  summary?: string
  body?: string
  topics?: string[]
  categoryKey?: string
  categoryTitle?: string
  region?: string
  publishedAt: string
  archived?: boolean
  image?: RawImage
}

export async function GET() {
  const rows = await client.fetch<Row[]>(
    `*[_type == "newsItem" && ${LIVE_STORY}] | order(publishedAt desc){
      title, "slug": slug.current, "summary": excerpt, "body": pt::text(content), "topics": tags[]->title,
      "categoryKey": categories[0]->key, "categoryTitle": categories[0]->title, region, publishedAt, archived,
      "image": mainImage{${IMAGE_FIELDS}}
    }`,
  )

  const stories = rows.map((row) => {
    // Cropped as the editor set it in the Studio, or the TNN editorial graphic when there is no photo
    const image = toStoryImage(row.image, row.slug, row.title)
    return {
      title: row.title,
      url: storyUrl(row.slug),
      summary: row.summary ?? "",
      body: (row.body ?? "").slice(0, 20000),
      topics: (row.topics ?? []).filter(Boolean),
      category: (row.categoryKey && CATEGORY_LABELS[row.categoryKey]) || row.categoryTitle || "",
      region: REGIONS.find((r) => r.slug === row.region)?.title ?? "",
      date: formatDate(row.publishedAt),
      archived: Boolean(row.archived),
      image: imageAt(image, 360),
      image_alt: image.alt,
    }
  })

  return Response.json(stories, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } })
}
