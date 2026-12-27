/**
 * SEO regression tests for web/lib/seo.ts
 *
 * These guard the invariants that are easy to regress silently:
 *  • canonical origin normalisation + absolute-URL building
 *  • the "publicly visible" gate (drafts / scheduled / future-dated out)
 *  • JSON-LD shape, including the deliberate choice NOT to blanket-label
 *    articles as NewsArticle.
 */

import { describe, it, expect, afterEach } from 'vitest'
import {
  siteUrl,
  absoluteUrl,
  publicArticleListWhere,
  isArticlePubliclyVisible,
  organizationSchema,
  websiteSchema,
  personSchema,
  articleSchema,
  breadcrumbSchema,
} from '../lib/seo'

const ENV_KEY = 'NEXT_PUBLIC_SITE_URL'
const PROD = 'https://www.thenigerianeconomists.com'

afterEach(() => {
  delete process.env[ENV_KEY]
})

describe('siteUrl', () => {
  it('falls back to the production www origin when the env var is empty', () => {
    process.env[ENV_KEY] = ''
    expect(siteUrl()).toBe(PROD)
  })

  it('falls back when the env var is unset', () => {
    delete process.env[ENV_KEY]
    expect(siteUrl()).toBe(PROD)
  })

  it('strips a trailing slash', () => {
    process.env[ENV_KEY] = 'https://www.thenigerianeconomists.com/'
    expect(siteUrl()).toBe(PROD)
  })

  it('respects a configured origin', () => {
    process.env[ENV_KEY] = 'http://localhost:3000'
    expect(siteUrl()).toBe('http://localhost:3000')
  })
})

describe('absoluteUrl', () => {
  it('joins a relative path to the origin', () => {
    process.env[ENV_KEY] = PROD
    expect(absoluteUrl('/articles/x')).toBe(`${PROD}/articles/x`)
  })

  it('adds a missing leading slash', () => {
    process.env[ENV_KEY] = PROD
    expect(absoluteUrl('articles/x')).toBe(`${PROD}/articles/x`)
  })

  it('passes through already-absolute URLs (e.g. R2 asset URLs)', () => {
    const r2 = 'https://cdn.example.com/img.png'
    expect(absoluteUrl(r2)).toBe(r2)
  })
})

describe('publicArticleListWhere', () => {
  it('requires PUBLISHED and a non-future publishedAt', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    const where = publicArticleListWhere(now)
    expect(where.status).toBe('PUBLISHED')
    expect(where.publishedAt).toEqual({ lte: now })
  })
})

describe('isArticlePubliclyVisible', () => {
  const now = new Date('2026-06-01T00:00:00Z')
  const past = new Date('2026-05-01T00:00:00Z')
  const future = new Date('2026-07-01T00:00:00Z')

  it('shows a published, past-dated article', () => {
    expect(isArticlePubliclyVisible({ status: 'PUBLISHED', publishedAt: past }, now)).toBe(true)
  })

  it('hides a future-dated (embargoed) published article', () => {
    expect(isArticlePubliclyVisible({ status: 'PUBLISHED', publishedAt: future }, now)).toBe(false)
  })

  it('hides drafts and scheduled articles', () => {
    expect(isArticlePubliclyVisible({ status: 'DRAFT', publishedAt: past }, now)).toBe(false)
    expect(isArticlePubliclyVisible({ status: 'SCHEDULED', publishedAt: past }, now)).toBe(false)
    expect(isArticlePubliclyVisible({ status: 'IN_REVIEW', publishedAt: null }, now)).toBe(false)
  })

  it('tolerates a legacy published article with no publishedAt', () => {
    expect(isArticlePubliclyVisible({ status: 'PUBLISHED', publishedAt: null }, now)).toBe(true)
  })
})

describe('organization + website schema', () => {
  it('emits a NewsMediaOrganization with a logo', () => {
    process.env[ENV_KEY] = PROD
    const org = organizationSchema()
    expect(org['@type']).toBe('NewsMediaOrganization')
    expect(org.url).toBe(PROD)
    expect(org.logo.url).toBe(`${PROD}/icon.png`)
    // must not fabricate social profiles
    expect('sameAs' in org).toBe(false)
  })

  it('exposes a SearchAction pointing at /search', () => {
    process.env[ENV_KEY] = PROD
    const site = websiteSchema()
    expect(site['@type']).toBe('WebSite')
    expect(site.potentialAction.target.urlTemplate).toBe(
      `${PROD}/search?q={search_term_string}`,
    )
  })
})

describe('personSchema', () => {
  it('includes verified social links only', () => {
    process.env[ENV_KEY] = PROD
    const p = personSchema({
      name: 'Dr Jane Doe',
      slug: 'jane-doe',
      role: 'Economist',
      affiliation: 'CSEA',
      twitter: '@janedoe',
      linkedin: 'https://www.linkedin.com/in/janedoe',
    })
    expect(p['@type']).toBe('Person')
    expect(p.url).toBe(`${PROD}/authors/jane-doe`)
    expect(p.sameAs).toEqual([
      'https://twitter.com/janedoe',
      'https://www.linkedin.com/in/janedoe',
    ])
  })

  it('omits sameAs when no social links are present', () => {
    const p = personSchema({ name: 'Anon', slug: 'anon' })
    expect('sameAs' in p).toBe(false)
  })
})

describe('articleSchema', () => {
  process.env[ENV_KEY] = PROD
  const built = articleSchema({
    slug: 'phantom-liquidity',
    headline: 'The Phantom Liquidity in Nigeria’s FX Window',
    description: 'A thin market dressed up as a thick one.',
    section: 'Monetary Policy',
    images: ['https://cdn.example.com/a.png'],
    datePublished: new Date('2026-05-08T08:00:00Z'),
    dateModified: new Date('2026-05-09T08:00:00Z'),
    author: { name: 'Adesuwa Iyamah', slug: 'adesuwa-iyamah', twitter: 'aiyamah' },
  })

  it('is typed as Article, never NewsArticle (opinion/analysis safety)', () => {
    expect(built['@type']).toBe('Article')
    expect(JSON.stringify(built)).not.toContain('NewsArticle"')
  })

  it('carries abstract, wordCount and a speakable spec when provided', () => {
    const withAbstract = articleSchema({
      slug: 's', headline: 'H', description: 'd', images: [],
      author: { name: 'A', slug: 'a' },
      abstract: 'A short editor-written summary.', wordCount: 1234,
    })
    expect(withAbstract.abstract).toBe('A short editor-written summary.')
    expect(withAbstract.wordCount).toBe(1234)
    expect(withAbstract.speakable['@type']).toBe('SpeakableSpecification')
    // zero/absent wordCount is omitted (never a misleading 0)
    const noWords = articleSchema({ slug: 's', headline: 'H', description: 'd', images: [], author: { name: 'A', slug: 'a' } })
    expect('wordCount' in noWords).toBe(false)
    expect('abstract' in noWords).toBe(false)
  })

  it('carries headline, dates (ISO), author url, publisher and image', () => {
    expect(built.headline).toContain('Phantom Liquidity')
    expect(built.datePublished).toBe('2026-05-08T08:00:00.000Z')
    expect(built.dateModified).toBe('2026-05-09T08:00:00.000Z')
    expect(built.author.url).toBe(`${PROD}/authors/adesuwa-iyamah`)
    expect(built.publisher['@type']).toBe('NewsMediaOrganization')
    expect(built.image).toEqual(['https://cdn.example.com/a.png'])
    expect(built.mainEntityOfPage['@id']).toBe(`${PROD}/articles/phantom-liquidity`)
    expect(built.isAccessibleForFree).toBe(true)
  })
})

describe('breadcrumbSchema', () => {
  it('numbers positions from 1 and resolves absolute item URLs', () => {
    process.env[ENV_KEY] = PROD
    const bc = breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'FX', path: '/topics/fx' },
      { name: 'A piece', path: '/articles/a' },
    ])
    expect(bc.itemListElement).toHaveLength(3)
    expect(bc.itemListElement[0]).toMatchObject({ position: 1, item: `${PROD}/` })
    expect(bc.itemListElement[2]).toMatchObject({ position: 3, item: `${PROD}/articles/a` })
  })
})
