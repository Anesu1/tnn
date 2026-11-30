'use client'

import { useEffect } from 'react'
import { NextStudio } from 'next-sanity/studio'

import config from '../../../sanity.config'
import { handleStudioError, isStaleCodeError, reloadForNewVersion } from '../../../sanity/lib/studioErrors'

// The Studio, plus a safety net for errors outside React's error handling: a code file that
// failed to load after a deploy (reload once to get the new version) or any other uncaught error
// (recorded for diagnosis). See sanity/lib/studioErrors.ts.
export function Studio() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      // A <script> or <link> that failed to load reports on its element, not as an Error
      // (only the site's own code files: a third-party script failing is no reason to reload)
      const target = event.target as (HTMLScriptElement & HTMLLinkElement) | null
      if (target && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
        if ((target.src || target.href || '').includes('/_next/static/')) reloadForNewVersion()
        return
      }
      if (event.error) handleStudioError(event.error)
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      if (isStaleCodeError(event.reason)) handleStudioError(event.reason)
    }
    window.addEventListener('error', onError, true)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError, true)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])

  return <NextStudio config={config} />
}
