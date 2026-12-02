import { FollowBand, PageTitle } from "@/components/site/chrome"
import { StoryGrid } from "@/components/site/stories"
import { MIN_LISTING_ITEMS, pageMetadata, THIN_PAGE } from "@/lib/site/metadata"
import { getStories } from "@/lib/site/news"

export const revalidate = 60

const INTRO =
  "Earlier reporting with its original publication date. Events and figures may have changed since publication."

// Out of search results (and the sitemap) until stories have been archived
export async function generateMetadata() {
  const stories = await getStories("archived == true")
  return {
    ...pageMetadata({ title: "The TNN archive", description: INTRO, path: "/archive" }),
    ...(stories.length < MIN_LISTING_ITEMS && THIN_PAGE),
  }
}

export default async function ArchivePage() {
  const stories = await getStories("archived == true")
  return (
    <>
      <PageTitle label="The Narrative Network" title="The TNN archive" intro={INTRO} />
      {stories.length > 0 ? (
        <StoryGrid stories={stories} />
      ) : (
        <p className="empty">There are no archive stories yet. Browse the <a href="/latest">latest news</a>.</p>
      )}
      <FollowBand />
    </>
  )
}
