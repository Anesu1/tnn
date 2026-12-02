import { listingMetadata, ListingView, sectionListing } from "@/components/site/listings"
import { SECTIONS } from "@/lib/site/config"

export const revalidate = 60

// Older links used a Sanity category key or slug (e.g. /category/politics-governance), or a
// section that has since been renamed or replaced: those are redirected in next.config.mjs
export function generateStaticParams() {
  return SECTIONS.map((section) => ({ slug: section.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  return listingMetadata(await sectionListing((await params).slug), 1)
}

export default async function SectionPage({ params }: Props) {
  return <ListingView listing={await sectionListing((await params).slug)} page={1} />
}
