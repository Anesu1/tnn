import { listingMetadata, ListingView, regionListing } from "@/components/site/listings"
import { REGIONS } from "@/lib/site/config"

export const revalidate = 60

export function generateStaticParams() {
  return REGIONS.map((region) => ({ region: region.slug }))
}

type Props = { params: Promise<{ region: string }> }

export async function generateMetadata({ params }: Props) {
  return listingMetadata(await regionListing((await params).region), 1)
}

export default async function RegionPage({ params }: Props) {
  return <ListingView listing={await regionListing((await params).region)} page={1} />
}
