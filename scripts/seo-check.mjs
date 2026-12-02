// Checks that what search engines rely on still works after a deploy:
//   node scripts/seo-check.mjs                      (the live site)
//   node scripts/seo-check.mjs http://localhost:3000
// Fetches robots.txt, the sitemaps, the feed, llms.txt, the homepage, a section and a story, and
// checks status codes, canonical tags, that nothing is accidentally noindexed, and that the
// structured data parses. Exits with code 1 when something fails.

const base = (process.argv[2] ?? "https://thenarrativenetwork.org").replace(/\/$/, "")
const MIN_SITEMAP_URLS = 20
const failures = []

const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`)
  if (!ok) failures.push(message)
}

async function get(path) {
  const response = await fetch(`${base}${path}`, { redirect: "manual", headers: { "User-Agent": "tnn-seo-check" } })
  return { status: response.status, type: response.headers.get("content-type") ?? "", text: await response.text() }
}

// The canonical tag must point at the page's own (production) address
async function checkPage(path, { jsonLdType } = {}) {
  const page = await get(path)
  check(page.status === 200, `${path} returns 200 (got ${page.status})`)
  if (page.status !== 200) return page
  const canonical = page.text.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  const expected = `https://thenarrativenetwork.org${path === "/" ? "" : path}`
  check(canonical === expected || canonical === `${expected}/`, `${path} canonical is ${expected} (got ${canonical ?? "none"})`)
  check(!/<meta name="robots" content="[^"]*noindex/.test(page.text), `${path} is not noindexed`)
  const blocks = [...page.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1])
  let parsed = []
  try {
    parsed = blocks.map((block) => JSON.parse(block))
    check(true, `${path} structured data parses (${blocks.length} block${blocks.length === 1 ? "" : "s"})`)
  } catch (error) {
    check(false, `${path} structured data parses (${error.message})`)
  }
  if (jsonLdType) {
    check(parsed.some((d) => jsonLdType.test(d["@type"] ?? "")), `${path} has ${jsonLdType.source} structured data`)
  }
  return page
}

const robots = await get("/robots.txt")
check(robots.status === 200, "robots.txt returns 200")
check(!/^Disallow:\s*\/\s*$/m.test(robots.text), "robots.txt does not block the whole site")
check(/Sitemap: .*\/sitemap\.xml/.test(robots.text) && /Sitemap: .*\/news-sitemap\.xml/.test(robots.text), "robots.txt lists both sitemaps")

const sitemap = await get("/sitemap.xml")
const urls = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
check(sitemap.status === 200, "sitemap.xml returns 200")
check(urls.length >= MIN_SITEMAP_URLS, `sitemap.xml lists at least ${MIN_SITEMAP_URLS} addresses (got ${urls.length})`)

const news = await get("/news-sitemap.xml")
check(news.status === 200 && news.text.includes("<urlset"), "news-sitemap.xml returns a sitemap")

const feed = await get("/feed.xml")
check(feed.status === 200 && feed.text.includes("<item>"), "feed.xml has stories")

const llms = await get("/llms.txt")
check(llms.status === 200 && llms.text.startsWith("# "), "llms.txt is served")

const home = await checkPage("/", { jsonLdType: /NewsMediaOrganization/ })
check(/type="application\/rss\+xml"/.test(home.text ?? ""), "homepage links the RSS feed")

const section = urls.map((u) => new URL(u).pathname).find((p) => p.startsWith("/category/"))
if (section) await checkPage(section)

const story = urls.map((u) => new URL(u).pathname).find((p) => p.startsWith("/news/"))
check(Boolean(story), "sitemap.xml lists stories")
if (story) {
  await checkPage(story, { jsonLdType: /NewsArticle|BackgroundNewsArticle|ReportageNewsArticle/ })
  const graphic = await get(`/graphic/${story.slice("/news/".length)}`)
  check(graphic.status === 200 && graphic.type.startsWith("image/png"), `editorial graphic is a PNG (got ${graphic.status} ${graphic.type})`)
}

const missing = await get("/news/this-page-does-not-exist-seo-check")
check(missing.status === 404, `unknown story returns 404 (got ${missing.status})`)

console.log(failures.length ? `\n${failures.length} check(s) failed` : "\nAll checks passed")
process.exit(failures.length ? 1 : 0)
