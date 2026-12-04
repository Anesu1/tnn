import { client } from "@/sanity/lib/client"
import { urlFor } from "@/sanity/lib/image"
import { CATEGORY_LABELS, REGIONS, sectionForCategoryKey, SITE_URL, STORY_TYPES, type StoryType } from "./config"

type Crop = { top?: number; bottom?: number; left?: number; right?: number }
type Hotspot = { x?: number; y?: number }
export type RawImage = {
  ref?: string
  url?: string
  width?: number
  height?: number
  crop?: Crop
  hotspot?: Hotspot
  alt?: string
  caption?: string
}

// The photo fields a query needs so the site can use the crop and focal point editors set in the Studio
export const IMAGE_FIELDS = `alt, caption, crop, hotspot, "ref": asset._ref, "url": asset->url,
  "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height`

export type StoryImage = {
  url: string
  // Size after the editor's crop
  width: number
  height: number
  alt: string
  caption?: string
  // true for the generated TNN editorial graphic used when a story has no photo
  graphic?: boolean
  // The Sanity image (asset, crop, focal point), for building sized URLs
  source?: { asset: { _ref: string }; crop?: Crop; hotspot?: Hotspot }
  // CSS object-position from the focal point, so photos cropped to fit a card keep the subject in view
  focus?: string
}

// A story's photo, cropped as the editor set it in the Studio, or the TNN editorial graphic when there is none
export function toStoryImage(raw: RawImage | undefined, slug: string, title: string): StoryImage {
  if (!raw?.url || !raw.ref || !raw.width || !raw.height) {
    return {
      url: `/graphic/${slug}`,
      width: 1200,
      height: 675,
      alt: `TNN editorial graphic: ${title}`,
      caption: "Editorial graphic: The Narrative Network. No scene of the events is depicted.",
      graphic: true,
    }
  }
  const crop = { top: raw.crop?.top ?? 0, bottom: raw.crop?.bottom ?? 0, left: raw.crop?.left ?? 0, right: raw.crop?.right ?? 0 }
  const keptX = 1 - crop.left - crop.right
  const keptY = 1 - crop.top - crop.bottom
  const pct = (n: number) => `${Math.round(Math.min(1, Math.max(0, n)) * 1000) / 10}%`
  const focus =
    raw.hotspot?.x !== undefined && raw.hotspot?.y !== undefined && keptX > 0 && keptY > 0
      ? `${pct((raw.hotspot.x - crop.left) / keptX)} ${pct((raw.hotspot.y - crop.top) / keptY)}`
      : undefined
  return {
    // Sanity serves the same image under a readable file name, which Bing recommends
    url: `${raw.url}/${slug}.${raw.url.split(".").pop()}`,
    width: Math.max(1, Math.round(raw.width * (keptX > 0 ? keptX : 1))),
    height: Math.max(1, Math.round(raw.height * (keptY > 0 ? keptY : 1))),
    alt: raw.alt || title,
    caption: raw.caption,
    source: { asset: { _ref: raw.ref }, crop: raw.crop, hotspot: raw.hotspot },
    focus: focus === "50% 50%" ? undefined : focus,
  }
}

export type Story = {
  id: string
  title: string
  slug: string
  summary: string
  publishedAt: string
  updatedAt: string
  region?: string
  regionTitle?: string
  archived: boolean
  categoryKey?: string
  // Every section the story is filed under (the first is the main one)
  categoryKeys: string[]
  categoryLabel?: string
  sectionSlug?: string
  author?: { name: string; slug?: string }
  image: StoryImage
  tags: string[]
  // The same tags with their /topic/ address
  topics: Topic[]
  storyType: StoryType
  // Shown as a label for everything except ordinary news
  typeLabel?: string
  // Editor-set time of the last substantial update, when there has been one
  lastUpdated?: string
  // Homepage placement chosen by editors, only while it hasn't expired
  placement?: "lead" | "top"
  topOrder?: number
  // Breaking label, only until its end time
  breaking: boolean
}

export type Topic = { title: string; slug: string }

export type FullStory = Story & {
  seoTitle?: string
  seoDescription?: string
  content?: unknown[]
  plainText: string
  sources: { title: string; url: string }[]
  // From the author's profile, for the article's structured data
  authorRole?: string
  authorLinks: string[]
}

type RawStory = {
  _id: string
  _updatedAt: string
  title: string
  slug: string
  summary?: string
  publishedAt: string
  region?: string
  archived?: boolean
  categoryKey?: string
  categoryKeys?: string[]
  categoryTitle?: string
  author?: { name: string; slug?: string }
  image?: RawImage
  tags?: { title?: string; slug?: string }[]
  authorRole?: string
  authorLinks?: string[]
  content?: unknown[]
  plainText?: string
  sources?: { title?: string; url?: string }[]
  seoTitle?: string
  seoDescription?: string
  storyType?: string
  lastUpdated?: string
  placement?: string
  topOrder?: number
  featuredUntil?: string
  breaking?: boolean
  breakingUntil?: string
}

// Only published stories with a slug and date reach the public site (the client uses the published
// perspective). A story whose publish time is still in the future is scheduled: it stays hidden
// everywhere until then, and pages pick it up within a minute or two of that time.
export const LIVE_STORY = `defined(slug.current) && defined(publishedAt) && dateTime(publishedAt) <= dateTime(now())`
const PUBLIC_STORY = `_type == "newsItem" && ${LIVE_STORY}`

const STORY_FIELDS = `
  _id, _updatedAt, title, "slug": slug.current, "summary": excerpt, publishedAt, region, archived,
  "categoryKey": categories[0]->key, "categoryKeys": categories[]->key, "categoryTitle": categories[0]->title,
  "author": author->{name, "slug": slug.current},
  "image": mainImage{${IMAGE_FIELDS}},
  "tags": tags[]->{title, "slug": slug.current},
  storyType, lastUpdated, placement, topOrder, featuredUntil, breaking, breakingUntil`

const FULL_STORY_FIELDS = `${STORY_FIELDS}, content, "plainText": pt::text(content), "sources": sources[]{title, url}, seoTitle, seoDescription,
  "authorRole": author->role, "authorLinks": author->socialLinks[].url`

// Same shape as the Studio's Generate button (sanity/actions/setPublishedAt.ts): lower case,
// words joined by hyphens. Used for tags created without a slug.
export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Mn}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96)
    .replace(/-+$/, "")
}

function toTopics(tags: RawStory["tags"]): Topic[] {
  return (tags ?? []).flatMap((tag) => (tag?.title ? [{ title: tag.title, slug: tag.slug || slugify(tag.title) }] : []))
}

function toStory(raw: RawStory): Story {
  const region = REGIONS.find((r) => r.slug === raw.region)
  const categoryLabel = raw.categoryKey ? (CATEGORY_LABELS[raw.categoryKey] ?? raw.categoryTitle) : raw.categoryTitle
  const image = toStoryImage(raw.image, raw.slug, raw.title)

  const now = new Date().toISOString()
  const storyType = (raw.storyType && raw.storyType in STORY_TYPES ? raw.storyType : "news") as StoryType
  const placementActive = (raw.placement === "lead" || raw.placement === "top") && (!raw.featuredUntil || raw.featuredUntil > now)

  return {
    id: raw._id,
    title: raw.title,
    slug: raw.slug,
    summary: raw.summary ?? "",
    publishedAt: raw.publishedAt,
    // The editorial date: publish time, or the "Last substantial update" an editor sets. Not
    // _updatedAt, which also moves for typo fixes and housekeeping, so search engines only see real changes.
    updatedAt: raw.lastUpdated && raw.lastUpdated > raw.publishedAt ? raw.lastUpdated : raw.publishedAt,
    region: raw.region,
    regionTitle: region?.title,
    archived: Boolean(raw.archived),
    categoryKey: raw.categoryKey,
    categoryKeys: (raw.categoryKeys ?? []).filter(Boolean),
    categoryLabel,
    sectionSlug: sectionForCategoryKey(raw.categoryKey)?.slug,
    author: raw.author?.name ? raw.author : undefined,
    image,
    tags: toTopics(raw.tags).map((topic) => topic.title),
    topics: toTopics(raw.tags),
    storyType,
    typeLabel: storyType === "news" ? undefined : STORY_TYPES[storyType].label,
    lastUpdated: raw.lastUpdated && raw.lastUpdated > raw.publishedAt ? raw.lastUpdated : undefined,
    placement: placementActive ? (raw.placement as "lead" | "top") : undefined,
    topOrder: raw.topOrder,
    breaking: Boolean(raw.breaking && raw.breakingUntil && raw.breakingUntil > now),
  }
}

const options = { next: { revalidate: 60 } }

export async function getStories(filter = "", limit?: number): Promise<Story[]> {
  const range = limit ? `[0...${limit}]` : ""
  const raw = await client.fetch<RawStory[]>(
    `*[${PUBLIC_STORY}${filter ? ` && (${filter})` : ""}] | order(publishedAt desc)${range}{${STORY_FIELDS}}`,
    {},
    options,
  )
  return raw.map(toStory)
}

export async function getStoriesWith(filter: string, params: Record<string, unknown>, limit?: number) {
  const range = limit ? `[0...${limit}]` : ""
  const raw = await client.fetch<RawStory[]>(
    `*[${PUBLIC_STORY} && (${filter})] | order(publishedAt desc)${range}{${STORY_FIELDS}}`,
    params,
    options,
  )
  return raw.map(toStory)
}

export async function getStory(slug: string): Promise<FullStory | null> {
  const raw = await client.fetch<RawStory | null>(
    `*[${PUBLIC_STORY} && slug.current == $slug][0]{${FULL_STORY_FIELDS}}`,
    { slug },
    options,
  )
  if (!raw) return null
  return {
    ...toStory(raw),
    content: raw.content,
    plainText: raw.plainText ?? "",
    sources: (raw.sources ?? []).filter((s): s is { title: string; url: string } => Boolean(s.title && s.url)),
    seoTitle: raw.seoTitle?.trim() || undefined,
    seoDescription: raw.seoDescription?.trim() || undefined,
    authorRole: raw.authorRole?.trim() || undefined,
    authorLinks: (raw.authorLinks ?? []).filter((url) => /^https?:\/\//.test(url ?? "")),
  }
}

// Every tag with the number of live stories it is on. A topic page goes into search results
// (and the sitemap, and story pages link to it) once it has MIN_LISTING_ITEMS stories.
export async function getTopics(): Promise<(Topic & { id: string; count: number })[]> {
  const raw = await client.fetch<{ _id: string; title?: string; slug?: string; count: number }[]>(
    `*[_type == "tag" && defined(title)]{_id, title, "slug": slug.current,
      "count": count(*[${PUBLIC_STORY} && references(^._id)])} | order(count desc, title asc)`,
    {},
    options,
  )
  return raw.map((tag) => ({ id: tag._id, title: tag.title!, slug: tag.slug || slugify(tag.title!), count: tag.count }))
}

// Long listings are split into pages of this many stories: /latest, then /latest/page/2…
export const PAGE_SIZE = 30

// The stories on page `page` (1-based) of a listing, or null when there is no such page.
// Page 1 always exists, even when the listing is empty.
export function listingPage<T>(items: T[], page: number) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  if (!Number.isInteger(page) || page < 1 || page > pages) return null
  return { items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), page, pages }
}

// "/latest/page/2" → 2. Page 1 has no number (it is "/latest"), so "1" and anything else is not a page.
export function pageParam(value: string) {
  return /^[1-9]\d*$/.test(value) && value !== "1" ? Number(value) : null
}

// Cards show at most 177 characters of the summary, like the reference design
export function cardSummary(text: string) {
  return text.length > 178 ? `${text.slice(0, 177)}…` : text
}

// Worked out from the story text (about 200 words a minute), so it is always right
export function readTimeFor(story: { plainText?: string }) {
  const words = (story.plainText ?? "").split(/\s+/).filter(Boolean).length
  return `${Math.max(1, Math.round(words / 200))} min read`
}

export function storyUrl(slug: string, absolute = false) {
  return `${absolute ? SITE_URL : ""}/news/${slug}`
}

// One photo at one width. Sanity's image-URL helper applies the editor's crop; the path keeps
// the readable file name.
export function imageAt(image: StoryImage, w: number) {
  if (image.graphic) return image.url
  if (!image.source) return `${image.url}?w=${w}&fm=webp&q=82`
  const query = urlFor(image.source).width(w).format("webp").quality(82).url().split("?")[1]
  return `${image.url}?${query}`
}

// Responsive Sanity image URLs at the widths the reference design uses
export function imageSources(image: StoryImage) {
  if (image.graphic) return { src: image.url, large: image.url, srcSet: undefined }
  const largest = Math.min(image.width, 1200)
  const widths = [...new Set([...[360, 720].filter((w) => w < largest), largest])]
  const at = (w: number) => imageAt(image, w)
  return {
    src: at(Math.min(720, largest)),
    large: at(largest),
    srcSet: widths.map((w) => `${at(w)} ${w}w`).join(","),
  }
}

// Homepage order, independent of publish time: the editors' lead story (newest active lead),
// else the newest breaking story, else the newest story; then the pinned top stories in their
// set order, topped up with the newest. Latest news stays chronological and skips these.
export function homepageStories(stories: Story[], topCount = 3) {
  const lead = stories.find((s) => s.placement === "lead") ?? stories.find((s) => s.breaking) ?? stories[0]
  const pinned = stories
    .filter((s) => s.placement === "top" && s !== lead)
    .sort((a, b) => (a.topOrder ?? 99) - (b.topOrder ?? 99) || b.publishedAt.localeCompare(a.publishedAt))
  const top = [...pinned, ...stories.filter((s) => s !== lead && !pinned.includes(s))].slice(0, topCount)
  const shown = new Set([lead, ...top].filter(Boolean).map((s) => s!.id))
  return {
    lead,
    top,
    latest: stories.filter((s) => !shown.has(s.id)),
    breaking: stories.filter((s) => s.breaking),
  }
}

// Words in a headline that name something (people, places, organisations): capitalised or
// all-caps words, not at the start of the headline and not common words
const COMMON = new Set(["The", "This", "That", "With", "From", "Over", "After", "Before", "Into", "Their", "There", "What", "When", "Where", "Will", "Says", "Said", "News", "Amid", "About", "More", "Than", "Govt", "Government"])
function names(text: string) {
  return new Set(
    text
      .replace(/[’']s\b/g, "")
      .split(/[^\p{L}\p{N}-]+/u)
      .slice(1)
      .filter((w) => w.length >= 4 && /^\p{Lu}/u.test(w) && !COMMON.has(w))
      .map((w) => w.toLowerCase()),
  )
}

// Significant ordinary words in a headline ("budget", "teachers"), for topic matching
const STOP = new Set(["about", "after", "against", "amid", "before", "between", "could", "their", "there", "these", "those", "under", "where", "which", "while", "would", "says", "said", "over", "into", "from", "with", "more", "than", "what", "when", "will", "have", "been", "being", "still", "again"])
function words(text: string) {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 5 && !STOP.has(w))
      .map((w) => w.replace(/s$/, "")),
  )
}

// Related stories for an article. A story counts as related only if it shares a topic with
// this one: a tag, a name or place in the headline, or significant headline words. Those come
// first (most in common first); then the same section, newest first; then the newest overall.
export async function relatedStories(story: Story, count = 3) {
  const candidates = (await getStories("", 150)).filter((s) => s.id !== story.id && !s.archived)
  const tags = new Set(story.tags)
  const storyNames = names(story.title)
  const storyWords = words(`${story.title} ${story.summary.slice(0, 160)}`)
  const now = Date.now()
  const topical = candidates
    .map((s) => {
      const shared =
        4 * s.tags.filter((t) => tags.has(t)).length +
        3 * Math.min(3, [...names(s.title)].filter((n) => storyNames.has(n)).length) +
        Math.min(3, [...words(`${s.title} ${s.summary.slice(0, 160)}`)].filter((w) => storyWords.has(w)).length)
      const bonus =
        (s.categoryKeys.some((k) => story.categoryKeys.includes(k)) ? 1 : 0) +
        (story.storyType !== "news" && s.storyType === story.storyType ? 0.5 : 0) +
        Math.max(0, 1 - (now - new Date(s.publishedAt).getTime()) / (60 * 86_400_000))
      return { s, shared, score: shared + bonus }
    })
    .filter((x) => x.shared >= 2)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.s)
  const sameSection = candidates.filter((s) => !topical.includes(s) && story.categoryKey && s.categoryKey === story.categoryKey)
  const rest = candidates.filter((s) => !topical.includes(s) && !sameSection.includes(s))
  return [...topical, ...sameSection, ...rest].slice(0, count)
}
