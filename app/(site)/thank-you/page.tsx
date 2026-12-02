import { StaticPage, staticPageMetadata } from "@/components/site/static-page"
import { THIN_PAGE } from "@/lib/site/metadata"

// A confirmation page after a form, not something to find in search results
export const metadata = { ...staticPageMetadata("thank-you", "/thank-you"), ...THIN_PAGE }

export default function ThankYouPage() {
  return <StaticPage name="thank-you" />
}
