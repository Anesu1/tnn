import { createClient } from 'next-sanity'

import { apiVersion, dataset, projectId } from '../env'

export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  // Sanity's API CDN: pages rebuild at most once a minute (revalidate = 60), and the CDN is cleared
  // when content is published, so it adds little delay while keeping requests within the plan's
  // larger CDN allowance. Code that must see a change at once (IndexNow, the desk) uses
  // client.withConfig({ useCdn: false }).
  useCdn: true,
  // Only ever serve published documents, so unapproved drafts never reach the public site
  perspective: 'published',
})
