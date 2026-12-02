import { listingMetadata, ListingView, topicListing } from "@/components/site/listings"

export const revalidate = 60

// Rendered on first visit, then cached (new tags appear without a deploy)
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  return listingMetadata(await topicListing((await params).slug), 1)
}

export default async function TopicPage({ params }: Props) {
  return <ListingView listing={await topicListing((await params).slug)} page={1} />
}
