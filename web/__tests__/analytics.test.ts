import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { track, trackOnce } from '../lib/analytics'

describe('analytics track / trackOnce', () => {
  beforeEach(() => {
    ;(window as unknown as { plausible: ReturnType<typeof vi.fn> }).plausible = vi.fn()
  })
  afterEach(() => {
    delete (window as unknown as { plausible?: unknown }).plausible
  })

  it('forwards event + props to Plausible', () => {
    track('Article Endorsed', { slug: 'x' })
    const p = (window as unknown as { plausible: ReturnType<typeof vi.fn> }).plausible
    expect(p).toHaveBeenCalledWith('Article Endorsed', { props: { slug: 'x' } })
  })

  it('never throws when Plausible is not loaded', () => {
    delete (window as unknown as { plausible?: unknown }).plausible
    expect(() => track('Article Shared', { slug: 'y', network: 'x' })).not.toThrow()
  })

  it('trackOnce fires at most once per dedupe key', () => {
    const p = (window as unknown as { plausible: ReturnType<typeof vi.fn> }).plausible
    trackOnce('read50:z', 'Article Read 50%', { slug: 'z' })
    trackOnce('read50:z', 'Article Read 50%', { slug: 'z' })
    expect(p).toHaveBeenCalledTimes(1)
  })
})

describe('IndexNow ping', () => {
  const ORIGIN = 'https://www.thenigerianeconomists.com'
  beforeEach(() => {
    vi.resetModules()
    process.env.NEXT_PUBLIC_SITE_URL = ORIGIN
    vi.stubGlobal('fetch', vi.fn(async () => new Response('ok')))
  })
  afterEach(() => {
    delete process.env.INDEXNOW_KEY
    vi.unstubAllGlobals()
  })

  it('is a no-op when INDEXNOW_KEY is unset', async () => {
    delete process.env.INDEXNOW_KEY
    const { pingIndexNow } = await import('../lib/indexnow')
    await pingIndexNow([`${ORIGIN}/articles/a`])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('posts host, key, keyLocation and deduped urlList when configured', async () => {
    process.env.INDEXNOW_KEY = 'abc123def456'
    const { pingIndexNow } = await import('../lib/indexnow')
    await pingIndexNow([`${ORIGIN}/articles/a`, `${ORIGIN}/articles/a`, `${ORIGIN}/`])
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, opts] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe('https://api.indexnow.org/indexnow')
    const body = JSON.parse((opts as RequestInit).body as string)
    expect(body.host).toBe('www.thenigerianeconomists.com')
    expect(body.key).toBe('abc123def456')
    expect(body.keyLocation).toBe(`${ORIGIN}/indexnow-key.txt`)
    expect(body.urlList).toEqual([`${ORIGIN}/articles/a`, `${ORIGIN}/`]) // deduped
  })
})
