// What the Studio does when it hits an error it can't recover from (sanity.config.ts
// onUncaughtError, plus window listeners in app/studio/[[...tool]]/studio.tsx):
//
// 1. After a deploy, a Studio tab opened before it asks for code files that no longer exist
//    ("Failed to fetch dynamically imported module", "ChunkLoadError"). Reloading fetches the
//    new version, so the page reloads itself once instead of showing the crash screen.
// 2. Anything else is sent to /api/studio-error and stored, so crashes can be diagnosed from
//    the real error instead of a description of it.

const STALE_CODE =
  /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i

const RELOAD_KEY = 'tnn-studio-reloaded-at'

export function isStaleCodeError(error: unknown) {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  return STALE_CODE.test(text)
}

// Reload at most once a minute, so a real outage can't cause a reload loop
export function reloadForNewVersion() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < 60_000) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

const reported = new Set<string>()

export function reportStudioError(error: unknown, componentStack?: string | null) {
  try {
    const err = error instanceof Error ? error : new Error(String(error))
    const key = `${err.name}:${err.message}`
    // The same error often fires several times in a row; send it once per page load
    if (reported.has(key) || reported.size > 20) return
    reported.add(key)
    const body = JSON.stringify({
      name: err.name,
      message: err.message.slice(0, 1000),
      stack: (err.stack ?? '').slice(0, 4000),
      componentStack: (componentStack ?? '').slice(0, 3000),
      url: window.location.pathname.slice(0, 500),
    })
    const blob = new Blob([body], { type: 'application/json' })
    if (!navigator.sendBeacon?.('/api/studio-error', blob)) {
      void fetch('/api/studio-error', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true })
    }
  } catch {
    // Reporting must never cause another error
  }
}

export function handleStudioError(error: unknown, componentStack?: string | null) {
  if (isStaleCodeError(error) && reloadForNewVersion()) return
  reportStudioError(error, componentStack)
}
