import type { ReactNode } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { FollowBand, PageTitle } from "@/components/site/chrome"
import { FeatureStory, Pagination, StoryGrid } from "@/components/site/stories"
import { REGIONS, SECTIONS } from "@/lib/site/config"
import { MIN_LISTING_ITEMS, pageMetadata, THIN_PAGE } from "@/lib/site/metadata"
import { getStories, getStoriesWith, getTopics, listingPage, type Story } from "@/lib/site/news"

// The story listings that can run long: Latest news, sections, regions and topics. Page 1 is
// the listing's own address (/latest); later pages are /latest/page/2… with their own canonical,
// so every story stays a few clicks from the listing instead of one very long page.

type Listing = {
  base: string
  // For the <title> and search results
  title: string
  description: string
  // On the page
  heading: string
  intro: string
  empty: ReactNode
  stories: Story[]
  // Sections and topics open with a large lead story
  lead?: boolean
  // Kept out of search results until it has a few stories (see MIN_LISTING_ITEMS)
  thin?: boolean
}

const browseLatest = (
  <>
    Browse the <a href="/latest">latest news</a>.
  </>
)

export async function latestListing(): Promise<Listing> {
  return {
    base: "/latest",
    title: "Latest Zimbabwe and Africa news",
    description:
      "The latest news from The Narrative Network, newest first: Zimbabwe, Africa and the world, across politics, business, health, education, sport and culture.",
    heading: "Latest news",
    intro: "The latest reporting from TNN. Earlier articles are available in the archive.",
    empty: <>No stories yet.</>,
    stories: await getStories("archived != true"),
  }
}

export async function sectionListing(slug: string): Promise<Listing | null> {
  const section = SECTIONS.find((s) => s.slug === slug)
  if (!section) return null
  const stories = await getStoriesWith("categories[0]->key in $keys", { keys: [...section.keys] })
  return {
    base: `/category/${section.slug}`,
    title: `${section.title} news`,
    description: `${section.about} Latest reporting from TNN.`,
    heading: section.title,
    intro: section.about,
    empty: <>No stories in {section.title} yet. {browseLatest}</>,
    stories,
    lead: true,
    thin: stories.length < MIN_LISTING_ITEMS,
  }
}

export async function regionListing(slug: string): Promise<Listing | null> {
  const region = REGIONS.find((r) => r.slug === slug)
  if (!region) return null
  const stories = await getStoriesWith("region == $region", { region: region.slug })
  return {
    base: `/region/${region.slug}`,
    title: `${region.title} news: latest stories and analysis`,
    description: region.about,
    heading: region.title,
    intro: region.intro,
    empty: <>No stories from {region.title} yet. {browseLatest}</>,
    stories,
    thin: stories.length < MIN_LISTING_ITEMS,
  }
}

// One page per tag (a person, place, organisation or running story)
export async function topicListing(slug: string): Promise<Listing | null> {
  const topic = (await getTopics()).find((t) => t.slug === slug)
  if (!topic) return null
  const stories = await getStoriesWith("references($id)", { id: topic.id })
  return {
    base: `/topic/${topic.slug}`,
    title: `${topic.title}: latest news and updates`,
    description: `Latest news, analysis and updates about ${topic.title} from The Narrative Network (TNN): every story we have published on ${topic.title}, newest first.`,
    heading: topic.title,
    intro: `Every TNN story about ${topic.title}, newest first.`,
    empty: <>No stories about {topic.title} yet. {browseLatest}</>,
    stories,
    lead: true,
    thin: stories.length < MIN_LISTING_ITEMS,
  }
}

export function listingMetadata(listing: Listing | null, page: number): Metadata {
  if (!listing || !listingPage(listing.stories, page)) return {}
  const paged = page > 1
  return {
    ...pageMetadata({
      title: paged ? `${listing.title}, page ${page}` : listing.title,
      description: paged ? `Page ${page}. ${listing.description}` : listing.description,
      path: paged ? `${listing.base}/page/${page}` : listing.base,
    }),
    ...(listing.thin && THIN_PAGE),
  }
}

export function ListingView({ listing, page }: { listing: Listing | null; page: number }) {
  const current = listing && listingPage(listing.stories, page)
  if (!listing || !current) notFound()
  const [first, ...others] = current.items
  const withLead = listing.lead && page === 1 && first

  return (
    <>
      <PageTitle
        label="The Narrative Network"
        title={page > 1 ? `${listing.heading}: page ${page}` : listing.heading}
        intro={page > 1 ? undefined : listing.intro}
      />
      {current.items.length === 0 ? (
        <p className="empty">{listing.empty}</p>
      ) : withLead ? (
        <>
          <div className="listing-lead">
            <FeatureStory story={first} heading="h2" />
          </div>
          <StoryGrid stories={others} />
        </>
      ) : (
        <StoryGrid stories={current.items} />
      )}
      <Pagination base={listing.base} page={page} pages={current.pages} />
      <FollowBand />
    </>
  )
}
