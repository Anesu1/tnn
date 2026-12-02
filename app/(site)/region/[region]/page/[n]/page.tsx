import { notFound } from "next/navigation"

import { listingMetadata, ListingView, regionListing } from "@/components/site/listings"
import { pageParam } from "@/lib/site/news"

export const revalidate = 60

// Rendered on first visit, then cached like the other listings (none are built at deploy)
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ region: string; n: string }> }

export async function generateMetadata({ params }: Props) {
  const { region, n } = await params
  const page = pageParam(n)
  return page ? listingMetadata(await regionListing(region), page) : {}
}

export default async function RegionPageN({ params }: Props) {
  const { region, n } = await params
  const page = pageParam(n)
  if (!page) notFound()
  return <ListingView listing={await regionListing(region)} page={page} />
}
