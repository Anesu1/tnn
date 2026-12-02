import { notFound } from "next/navigation"

import { listingMetadata, ListingView, topicListing } from "@/components/site/listings"
import { pageParam } from "@/lib/site/news"

export const revalidate = 60

// Rendered on first visit, then cached like the other listings (none are built at deploy)
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string; n: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug, n } = await params
  const page = pageParam(n)
  return page ? listingMetadata(await topicListing(slug), page) : {}
}

export default async function TopicPageN({ params }: Props) {
  const { slug, n } = await params
  const page = pageParam(n)
  if (!page) notFound()
  return <ListingView listing={await topicListing(slug)} page={page} />
}
