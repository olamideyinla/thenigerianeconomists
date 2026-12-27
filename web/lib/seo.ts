// ═══════════════════════════════════════════════════════════════════
// SEO helpers — single source of truth for the canonical site origin,
// absolute-URL construction, the "publicly visible article" query gate,
// and schema.org JSON-LD builders.
//
// Design notes:
//  • We use `|| fallback` (NOT `??`) so an empty-string env var falls back
//    to the production origin instead of producing `new URL('')`.
//  • The canonical origin is the www host, matching the live site.
//  • Article is typed as schema.org `Article` (not `NewsArticle`). The
//    publication is analysis/commentary/opinion and has no per-article
//    field asserting reported news, so we must not blanket-label pieces as
//    NewsArticle. `Article` is always accurate. A NewsArticle subtype can
//    be applied per-article once an editorial content-type field exists.
// ═══════════════════════════════════════════════════════════════════

export const SITE_NAME = 'The Nigerian Economists'
export const SITE_DESCRIPTION =
  'Rigorous economic analysis and commentary on Nigeria and Africa.'
export const SITE_LOCALE = 'en_NG'
export const SITE_LANGUAGE = 'en-NG'

const FALLBACK_ORIGIN = 'https://www.thenigerianeconomists.com'

/** Canonical site origin, normalised with no trailing slash. */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || FALLBACK_ORIGIN
  return raw.replace(/\/+$/, '')
}

/** Build an absolute URL from a site-relative path (e.g. `/articles/x`). */
export function absoluteUrl(path = '/'): string {
  if (/^https?:\/\//i.test(path)) return path
  const p = path.startsWith('/') ? path : `/${path}`
  return `${siteUrl()}${p}`
}

// ─── Visibility gate ──────────────────────────────────────────────
//
// A "publicly visible" article is PUBLISHED *and* its publishedAt is in
// the past. This keeps DRAFT / IN_REVIEW / SCHEDULED and any future-dated
// (embargoed) article out of every reader-facing surface, sitemap, and feed.

/** Prisma `where` clause for article *listings*, sitemap and feeds. */
export function publicArticleListWhere(now: Date = new Date()) {
  return { status: 'PUBLISHED' as const, publishedAt: { lte: now } }
}

/**
 * Should a single article be viewable at its URL right now?
 * Blocks drafts/scheduled and future-dated pieces, but tolerates a legacy
 * PUBLISHED row with a null publishedAt so existing URLs are never broken.
 */
export function isArticlePubliclyVisible(
  article: { status: string; publishedAt: Date | null },
  now: Date = new Date(),
): boolean {
  if (article.status !== 'PUBLISHED') return false
  if (article.publishedAt && article.publishedAt.getTime() > now.getTime()) return false
  return true
}

// ─── Structured data (JSON-LD) ────────────────────────────────────

const ORG_ID = () => `${siteUrl()}/#organization`
const WEBSITE_ID = () => `${siteUrl()}/#website`

/**
 * Organization / NewsMediaOrganization node.
 * `sameAs` is intentionally omitted — we do not fabricate social profiles.
 * Populate it only with verified, owned profile URLs.
 */
export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    '@id': ORG_ID(),
    name: SITE_NAME,
    url: siteUrl(),
    description: SITE_DESCRIPTION,
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl('/icon.png'),
    },
  }
}

export function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID(),
    name: SITE_NAME,
    url: siteUrl(),
    description: SITE_DESCRIPTION,
    inLanguage: SITE_LANGUAGE,
    publisher: { '@id': ORG_ID() },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl()}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }
}

export interface AuthorInput {
  name: string
  slug: string
  role?: string | null
  affiliation?: string | null
  /** Show affiliation only when the contributor has granted permission. */
  affiliationPublic?: boolean | null
  twitter?: string | null
  linkedin?: string | null
  website?: string | null
  orcid?: string | null
  /** Verified, editor-entered qualifications (never fabricated). */
  credentials?: string | null
  bio?: string | null
  imageUrl?: string | null
  /** Areas of expertise (derived from published topics + interests). */
  knowsAbout?: string[]
}

/** Verified / approved links only — never invented. */
function authorSameAs(author: AuthorInput): string[] {
  const out: string[] = []
  if (author.twitter) out.push(`https://twitter.com/${author.twitter.replace(/^@/, '')}`)
  if (author.linkedin) out.push(author.linkedin)
  if (author.website) out.push(author.website)
  if (author.orcid) out.push(`https://orcid.org/${author.orcid.replace(/^https?:\/\/orcid\.org\//, '')}`)
  return out
}

export function personSchema(author: AuthorInput) {
  const sameAs = authorSameAs(author)
  // Only assert an affiliation when permission has been granted — never
  // implies institutional endorsement.
  const showAffiliation = !!author.affiliation && author.affiliationPublic !== false
  const knowsAbout = (author.knowsAbout ?? []).filter(Boolean)
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: author.name,
    url: absoluteUrl(`/authors/${author.slug}`),
    ...(author.role ? { jobTitle: author.role } : {}),
    ...(author.bio ? { description: author.bio } : {}),
    ...(author.imageUrl ? { image: author.imageUrl } : {}),
    ...(showAffiliation
      ? { worksFor: { '@type': 'Organization', name: author.affiliation } }
      : {}),
    ...(knowsAbout.length ? { knowsAbout } : {}),
    ...(author.credentials
      ? { hasCredential: { '@type': 'EducationalOccupationalCredential', name: author.credentials } }
      : {}),
    ...(sameAs.length ? { sameAs } : {}),
  }
}

export interface ArticleSchemaInput {
  slug: string
  headline: string
  description: string
  section?: string | null
  images: string[]
  datePublished?: Date | null
  dateModified?: Date | null
  author: AuthorInput
  /** Author/editor-written summary (never auto-generated). */
  abstract?: string | null
  wordCount?: number | null
}

export function articleSchema(a: ArticleSchemaInput) {
  const url = absoluteUrl(`/articles/${a.slug}`)
  return {
    '@context': 'https://schema.org',
    // See file header: Article (not NewsArticle) — accurate for analysis/opinion.
    '@type': 'Article',
    headline: a.headline.slice(0, 110), // schema.org recommends ≤110 chars
    description: a.description,
    ...(a.abstract ? { abstract: a.abstract } : {}),
    ...(a.section ? { articleSection: a.section, keywords: a.section } : {}),
    ...(a.wordCount && a.wordCount > 0 ? { wordCount: a.wordCount } : {}),
    inLanguage: SITE_LANGUAGE,
    // Point voice/answer engines at the headline + standfirst/summary.
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector: ['.article-headline', '.article-deck', '.article-summary'],
    },
    ...(a.images.length ? { image: a.images } : {}),
    author: {
      '@type': 'Person',
      name: a.author.name,
      url: absoluteUrl(`/authors/${a.author.slug}`),
      ...(authorSameAs(a.author).length ? { sameAs: authorSameAs(a.author) } : {}),
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      '@id': ORG_ID(),
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: absoluteUrl('/icon.png') },
    },
    ...(a.datePublished ? { datePublished: a.datePublished.toISOString() } : {}),
    ...(a.dateModified ? { dateModified: a.dateModified.toISOString() } : {}),
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    isAccessibleForFree: true,
  }
}

export interface Crumb {
  name: string
  path: string
}

export function breadcrumbSchema(crumbs: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  }
}

/** Small helper to serialise JSON-LD for `dangerouslySetInnerHTML`. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data)
}
