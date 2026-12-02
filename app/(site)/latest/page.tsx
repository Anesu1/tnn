import { latestListing, listingMetadata, ListingView } from "@/components/site/listings"

export const revalidate = 60

export async function generateMetadata() {
  return listingMetadata(await latestListing(), 1)
}

export default async function LatestPage() {
  return <ListingView listing={await latestListing()} page={1} />
}
