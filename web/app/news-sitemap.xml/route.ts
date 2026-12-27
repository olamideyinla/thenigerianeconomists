// ═══════════════════════════════════════════════════════════════════
// Google News sitemap.
//
// EVALUATION — is a dedicated news sitemap appropriate here?
//   Yes, conditionally. The Nigerian Economists is a dated, editorially
//   governed publication producing timely economic analysis, so a news
//   sitemap is the correct discovery surface *if* the site is accepted
//   into Google News via Publisher Center. Per spec, a news sitemap lists
//   only URLs published in the last 48 hours; it is harmless (valid, empty
//   <urlset>) when nothing qualifies.
//
//   IMPORTANT: Producing this file does NOT guarantee Google News
//   inclusion. Inclusion depends on Publisher Center acceptance and
//   Google's own policies. This file only makes qualifying articles
//   discoverable *once* the publication is approved.
//
//   Articles are gated identically to the rest of the site (PUBLISHED and
//   publishedAt in the past), so drafts/scheduled/embargoed pieces never
//   appear. Opinion/analysis is not relabelled as reported news anywhere.
// ═══════════════════════════════════════════════════════════════════

import { db } from '@/lib/db'
import { siteUrl, SITE_NAME } from '@/lib/seo'

export const dynamic = 'force-dynamic'

const BASE = siteUrl()
const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export async function GET() {
  const now = new Date()
  const windowStart = new Date(now.getTime() - NEWS_WINDOW_MS)

  const articles = await db.article.findMany({
    where: {
      status: 'PUBLISHED',
      publishedAt: { gte: windowStart, lte: now },
    },
    select: { slug: true, headline: true, publishedAt: true },
    orderBy: { publishedAt: 'desc' },
    take: 1000, // Google News caps news sitemaps at 1,000 URLs
  })

  const urls = articles
    .map((a) => {
      const loc = `${BASE}/articles/${a.slug}`
      const date = a.publishedAt ? new Date(a.publishedAt).toISOString() : now.toISOString()
      return `  <url>
    <loc>${loc}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(SITE_NAME)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${date}</news:publication_date>
      <news:title>${escapeXml(a.headline)}</news:title>
    </news:news>
  </url>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
    },
  })
}
