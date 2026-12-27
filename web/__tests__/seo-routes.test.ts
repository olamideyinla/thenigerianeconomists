/**
 * SEO regression tests for the generated routes: sitemap.xml, feed.xml,
 * news-sitemap.xml and robots.txt.
 *
 * Prisma is mocked so these run without a database. The assertions lock in:
 *  • every surface filters to PUBLISHED + non-future (no draft/embargo leak)
 *  • a single canonical www origin is used everywhere
 *  • the RSS feed is well-formed, and the news sitemap uses the news schema
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'

// Set the canonical origin BEFORE the route modules compute their BASE.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SITE_URL = 'https://www.thenigerianeconomists.com'
})

const db = vi.hoisted(() => ({
  article: { findMany: vi.fn() },
  author: { findMany: vi.fn() },
  topic: { findMany: vi.fn() },
  synthesis: { findMany: vi.fn() },
}))

vi.mock('@/lib/db', () => ({ db }))

import sitemap from '@/app/sitemap'
import robots from '@/app/robots'
import { GET as feedGET } from '@/app/feed.xml/route'
import { GET as newsGET } from '@/app/news-sitemap.xml/route'
import { GET as llmsGET } from '@/app/llms.txt/route'

const ORIGIN = 'https://www.thenigerianeconomists.com'

beforeEach(() => {
  vi.clearAllMocks()
  db.article.findMany.mockResolvedValue([])
  db.author.findMany.mockResolvedValue([])
  db.topic.findMany.mockResolvedValue([])
  db.synthesis.findMany.mockResolvedValue([])
})

describe('sitemap.xml', () => {
  it('gates articles to PUBLISHED and non-future publishedAt', async () => {
    await sitemap()
    const call = db.article.findMany.mock.calls[0][0]
    expect(call.where.status).toBe('PUBLISHED')
    expect(call.where.publishedAt.lte).toBeInstanceOf(Date)
  })

  it('gates syntheses to a non-future publishedAt', async () => {
    await sitemap()
    const call = db.synthesis.findMany.mock.calls[0][0]
    expect(call.where.publishedAt.not).toBeNull()
    expect(call.where.publishedAt.lte).toBeInstanceOf(Date)
  })

  it('uses the canonical www origin and includes gated article URLs', async () => {
    db.article.findMany.mockResolvedValue([
      { slug: 'a-piece', publishedAt: new Date('2026-05-08T08:00:00Z'), updatedAt: new Date('2026-05-09T08:00:00Z') },
    ])
    const entries = await sitemap()
    const urls = entries.map((e) => e.url)
    expect(urls).toContain(ORIGIN)
    expect(urls).toContain(`${ORIGIN}/articles/a-piece`)
    // nothing should ever point at localhost or a non-www host
    expect(urls.every((u) => u.startsWith(ORIGIN))).toBe(true)
  })
})

describe('feed.xml', () => {
  beforeEach(() => {
    db.article.findMany.mockResolvedValue([
      {
        slug: 'fx-window',
        headline: 'Phantom Liquidity & the <FX> Window',
        deck: 'A thin market dressed up as a thick one.',
        author: { name: 'Adesuwa Iyamah' },
        topic: { name: 'Monetary Policy' },
        publishedAt: new Date('2026-05-08T08:00:00Z'),
      },
    ])
  })

  it('gates the item query to PUBLISHED + non-future', async () => {
    await feedGET()
    const call = db.article.findMany.mock.calls[0][0]
    expect(call.where.status).toBe('PUBLISHED')
    expect(call.where.publishedAt.lte).toBeInstanceOf(Date)
  })

  it('is well-formed RSS with dc:creator and the canonical origin', async () => {
    const res = await feedGET()
    const xml = await res.text()
    expect(res.headers.get('Content-Type')).toContain('application/rss+xml')
    expect(xml).toContain('xmlns:dc="http://purl.org/dc/elements/1.1/"')
    expect(xml).toContain('<dc:creator>Adesuwa Iyamah</dc:creator>')
    expect(xml).toContain(`<link>${ORIGIN}/articles/fx-window</link>`)
    expect(xml).toContain(`href="${ORIGIN}/feed.xml"`)
    // XML-escaped unsafe characters in the headline
    expect(xml).toContain('Phantom Liquidity &amp; the &lt;FX&gt; Window')
  })
})

describe('news-sitemap.xml', () => {
  it('queries only the trailing 48-hour window of published articles', async () => {
    await newsGET()
    const call = db.article.findMany.mock.calls[0][0]
    expect(call.where.status).toBe('PUBLISHED')
    expect(call.where.publishedAt.gte).toBeInstanceOf(Date)
    expect(call.where.publishedAt.lte).toBeInstanceOf(Date)
    const windowMs = call.where.publishedAt.lte.getTime() - call.where.publishedAt.gte.getTime()
    expect(windowMs).toBe(48 * 60 * 60 * 1000)
  })

  it('emits a valid news urlset', async () => {
    db.article.findMany.mockResolvedValue([
      { slug: 'today', headline: 'A timely note', publishedAt: new Date() },
    ])
    const res = await newsGET()
    const xml = await res.text()
    expect(xml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"')
    expect(xml).toContain('<news:name>The Nigerian Economists</news:name>')
    expect(xml).toContain(`<loc>${ORIGIN}/articles/today</loc>`)
  })

  it('returns a valid (empty) urlset when nothing qualifies', async () => {
    const res = await newsGET()
    const xml = await res.text()
    expect(xml).toContain('<urlset')
    expect(xml).toContain('</urlset>')
  })
})

describe('robots.txt', () => {
  it('explicitly welcomes AI/answer-engine crawlers (not blocked)', () => {
    const r = robots()
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules]
    const agents = rules.flatMap((x) => {
      const ua = x?.userAgent
      return Array.isArray(ua) ? ua : ua ? [ua] : []
    })
    for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) {
      expect(agents).toContain(bot)
    }
    // The AI rule must still protect private paths but allow content.
    const aiRule = rules.find((x) => Array.isArray(x?.userAgent) && (x!.userAgent as string[]).includes('GPTBot'))!
    expect(aiRule.allow).toBe('/')
    expect(aiRule.disallow).toContain('/admin/')
  })

  it('disallows private areas and lists both sitemaps on the www host', () => {
    const r = robots()
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules
    const disallow = (rule?.disallow as string[] | undefined) ?? []
    expect(disallow).toContain('/admin/')
    expect(disallow).toContain('/api/')
    expect(r.host).toBe(ORIGIN)
    expect(r.sitemap).toEqual([`${ORIGIN}/sitemap.xml`, `${ORIGIN}/news-sitemap.xml`])
  })
})

describe('llms.txt', () => {
  it('is a factual AI guide: no endorsement/citation guarantee, lists real data', async () => {
    db.topic.findMany.mockResolvedValue([])
    const res = await llmsGET()
    const txt = await res.text()
    expect(res.headers.get('Content-Type')).toContain('text/plain')
    expect(txt).toContain('# The Nigerian Economists')
    // Guardrails: explicitly not an endorsement and not a citation guarantee.
    expect(txt).toMatch(/not imply any endorsement/i)
    expect(txt).toMatch(/not a\s+guarantee of citation/i)
    // Attribution is a request, and real datasets are linked.
    expect(txt).toMatch(/please attribute it to The Nigerian Economists/i)
    expect(txt).toContain(`${ORIGIN}/data/`)
  })
})
