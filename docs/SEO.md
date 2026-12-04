# Search engines: setup and checklist

What the site does on its own, and the few things to set up once.

## Already built in

- **Sitemaps**: `/sitemap.xml` (every live story, and every listing page that is allowed into search
  results, with last-modified dates) and `/news-sitemap.xml` (the last 2 days, for Google News). Both
  are listed in `/robots.txt`.
- **Thin pages stay out of search**: a section, region, topic, author, story-type page or the archive
  is `noindex` (and left out of the sitemap) until it has 3 stories. `/search` and `/thank-you` are
  always `noindex`. Links on them are still followed.
- **Topic pages**: every tag has a page at `/topic/<tag>`, listing its stories newest first. Stories
  link to their topics once the topic has 3 stories.
- **Long listings are paged**: `/latest`, sections, regions and topics show 30 stories, then
  `/latest/page/2` and so on, each with its own canonical address.
- **Structured data**: NewsArticle (or Analysis/Opinion/etc. by story type) with publish and update
  times, language, tags as keywords and the author's role and profile links, BreadcrumbList on every
  story, Person on author pages, NewsMediaOrganization (with the editorial standards and corrections
  pages) and WebSite on the homepage.
- **Titles and descriptions**: every page has its own. Stories use the headline and summary, or the
  *Search headline* and *Search description* in the Studio (under "Search engines").
- **Images**: readable file names (the story's slug) and alt text from *Photo description*. Stories
  without a photo get a PNG editorial graphic (`/graphic/<slug>`), which also works as the WhatsApp,
  Facebook and X preview.
- **Feeds for readers and AI tools**: `/feed.xml` (RSS with author, section and image, linked from
  every page's `<head>`) and `/llms.txt` (sections, policies, feeds and the latest stories).
- **Moved and removed pages**: old addresses redirect with 301; removed stories return 404. A live
  story's slug is locked in the Studio, so its address never changes.
- **Scheduled stories** stay out of every page, feed and sitemap until their publish time.
- **IndexNow**: tells Bing straight away when a story is published, updated or unpublished (below).
- **Instant refresh**: the same webhook refreshes every page (`revalidatePath("/", "layout")`, 3 seconds
  after the change so Sanity's API CDN has it), so readers and crawlers see the change on their next
  visit instead of a copy up to a minute old. The hourly run does the same when scheduled stories go live.

## After each deploy

`npm run seo:check` (or `node scripts/seo-check.mjs <address>` for a preview or local server) checks
robots.txt, both sitemaps, the feed, llms.txt, and the homepage, a section and a story: status codes,
canonical tags, no stray `noindex`, structured data that parses, and that the editorial graphic is a
PNG. It exits with an error when something fails.

## Set up once

### 1. Netlify environment variables (scope: Functions)

| Name | Value |
|---|---|
| `INDEXNOW_KEY` | From `.env.local`. Public by design: the site serves it at `/indexnow-key.txt`. |
| `SANITY_WEBHOOK_SECRET` | From `.env.local`. Also pasted into the Sanity webhook below. |

`DESK_CRON_SECRET` (already set) authorises the hourly IndexNow run in `netlify/functions/indexnow.mts`.

### 2. Sanity webhook (sanity.io/manage → project → API → Webhooks → Create)

| Setting | Value |
|---|---|
| Name | IndexNow |
| URL | `https://thenarrativenetwork.org/api/indexnow` |
| Dataset | production |
| Trigger on | Create, Update, Delete |
| Filter | `_type == "newsItem"` |
| Projection | `{"slug": coalesce(after().slug.current, before().slug.current), "publishedAt": coalesce(after().publishedAt, before().publishedAt), "region": coalesce(after().region, before().region), "categoryKey": coalesce(after().categories[0]->key, before().categories[0]->key), "operation": delta::operation()}` (if `categoryKey` is missing the route looks it up, so older webhooks still work) |
| Status | Enable webhook |
| HTTP method | POST |
| API version | v2021-03-25 or later |
| Drafts | Off (only published changes) |
| Secret | the `SANITY_WEBHOOK_SECRET` value |

### 3. Bing Webmaster Tools (bing.com/webmasters)

1. Sign in and choose **Import from Google Search Console**. It verifies the site and copies the
   sitemaps in one step. (Or add the site and verify with the DNS record it gives you.)
2. Under **Sitemaps**, check both `/sitemap.xml` and `/news-sitemap.xml` are listed.
3. Under **IndexNow**, submissions start showing after the next story is published.

### 4. Google Search Console

Under **Sitemaps**, submit `https://thenarrativenetwork.org/news-sitemap.xml` (the main sitemap is
probably already there).

## For editors: what helps a story rank

- **Put the full name people search for in the headline or the Search headline**: "Prophet Uebert
  Angel arrested…", not "Prophet Angel arrested". Searchers type the names they know.
- **Say who, what, where in the first sentence** of the summary and the story. Bing and Google both
  favour pages that answer early.
- **Write a plain Search headline when the headline is a narrative one.** "Two prophets and the man on
  the bench" matches no search; "Uebert Angel and Walter Magaya court cases" does. The page still shows
  the editorial headline.
- **Tag every story** with the people, places and organisations in it ("Harare", "ZACC", "Uebert
  Angel"). Each tag becomes a topic page once it is on 3 stories; topic pages are what ranks for
  searches like "Harare news".
- **Write a real photo description** (what is in the picture), and choose the right section and region.
- **Use photos at least 1200 pixels wide.** Google Top Stories and Discover skip smaller images; the
  Studio warns below that size.
- **Don't backdate to move a story up the homepage**: use Homepage placement. (The slug can't be
  changed once a story is live.)
- **Set "Last substantial update"** when a story gains important new facts, not for typo fixes.
- **Fill in author profiles** (photo, role, bio, links) under People: named, credible authors help trust,
  and the role and links go into each story's structured data.
- **Link related TNN stories** inside the text where they genuinely add context, and link the
  sources you cite (a report, a court ruling, a UNICEF statement).
