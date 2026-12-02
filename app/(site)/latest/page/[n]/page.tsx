import { notFound } from "next/navigation"

import { latestListing, listingMetadata, ListingView } from "@/components/site/listings"
import { pageParam } from "@/lib/site/news"

export const revalidate = 60

// Rendered on first visit, then cached like the other listings (none are built at deploy)
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ n: string }> }

export async function generateMetadata({ params }: Props) {
  const page = pageParam((await params).n)
  return page ? listingMetadata(await latestListing(), page) : {}
}

export default async function LatestPageN({ params }: Props) {
  const page = pageParam((await params).n)
  if (!page) notFound()
  return <ListingView listing={await latestListing()} page={page} />
}
