import { db } from "@/lib/desk/db"

export const dynamic = "force-dynamic"

// Receives errors the Sanity Studio couldn't recover from (sanity/lib/studioErrors.ts) and keeps
// them for 30 days in desk.studio_errors. Studio users sign in to Sanity, not to this site, so
// the endpoint is open; it accepts only small JSON reports, caps how many it stores per hour,
// stores no IP address, and never sends anything back.

const MAX_BODY = 16_000
const PER_HOUR = 200

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : null)

export async function POST(request: Request) {
  const done = new Response(null, { status: 204 })
  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY) return done
    const body = JSON.parse(raw) as Record<string, unknown>
    const message = text(body.message, 1000)
    if (!message) return done

    const sql = db()
    const [{ count }] = await sql<{ count: number }[]>`select count(*)::int as count from studio_errors where at > now() - interval '1 hour'`
    if (count >= PER_HOUR) return done
    await sql`
      insert into studio_errors (name, message, stack, component_stack, url, user_agent)
      values (${text(body.name, 200)}, ${message}, ${text(body.stack, 4000)}, ${text(body.componentStack, 3000)},
        ${text(body.url, 500)}, ${(request.headers.get("user-agent") ?? "").slice(0, 300)})`
    await sql`delete from studio_errors where at < now() - interval '30 days'`
  } catch (error) {
    console.error("Studio error report failed", error)
  }
  return done
}
