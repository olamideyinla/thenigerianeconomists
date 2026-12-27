import { db } from '@/lib/db'
import { siteUrl, publicArticleListWhere, SITE_NAME, SITE_DESCRIPTION } from '@/lib/seo'

export const dynamic = 'force-dynamic'

const BASE = siteUrl()
const SITE_TITLE = SITE_NAME
const SITE_DESC = SITE_DESCRIPTION

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export async function GET() {
  const articles = await db.article.findMany({
    where: publicArticleListWhere(),
    include: {
      author: { select: { name: true } },
      topic: { select: { name: true } },
    },
    orderBy: { publishedAt: 'desc' },
    take: 50,
  })

  const items = articles
    .map((a) => {
      const url = `${BASE}/articles/${a.slug}`
      const pubDate = a.publishedAt ? new Date(a.publishedAt).toUTCString() : ''
      const title = escapeXml(a.headline)
      const desc = escapeXml(a.deck)
      const author = escapeXml(a.author.name)
      const category = escapeXml(a.topic.name)

      return `    <item>
      <title>${title}</title>
      <link>${url}</link>
      <description>${desc}</description>
      <dc:creator>${author}</dc:creator>
      <category>${category}</category>
      ${pubDate ? `<pubDate>${pubDate}</pubDate>` : ''}
      <guid isPermaLink="true">${url}</guid>
    </item>`
    })
    .join('\n')

  const lastBuildDate =
    articles[0]?.publishedAt
      ? new Date(articles[0].publishedAt).toUTCString()
      : new Date().toUTCString()

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${BASE}</link>
    <description>${escapeXml(SITE_DESC)}</description>
    <language>en-NG</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <generator>The Nigerian Economists</generator>
    <atom:link href="${BASE}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  })
}
