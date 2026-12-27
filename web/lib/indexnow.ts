// IndexNow — instantly notify Bing (and Yandex, Seznam, etc.) when a URL is
// published or changes. Privacy-neutral: it transmits only public URLs, no
// reader data. Entirely opt-in: a no-op unless INDEXNOW_KEY is configured.
//
// Setup: set INDEXNOW_KEY (a random 8–128 hex string). The key is served at
// /indexnow-key.txt (see app/indexnow-key.txt/route.ts), and that location is
// declared in each ping. See docs/ANALYTICS_MEASUREMENT.md.

import { siteUrl } from './seo'

export function indexNowKey(): string | undefined {
  return process.env.INDEXNOW_KEY || undefined
}

export function indexNowKeyLocation(): string {
  return `${siteUrl()}/indexnow-key.txt`
}

/**
 * Submit public URLs to IndexNow. Best-effort and non-blocking; never throws.
 * No-op when no key is configured or no URLs are given.
 */
export async function pingIndexNow(urls: string[]): Promise<void> {
  const key = indexNowKey()
  const unique = Array.from(new Set(urls.filter(Boolean)))
  if (!key || unique.length === 0) return

  const base = siteUrl()
  let host: string
  try {
    host = new URL(base).host
  } catch {
    return
  }

  try {
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation: indexNowKeyLocation(), urlList: unique }),
    })
  } catch (e) {
    console.error('[indexnow] ping failed', e)
  }
}
