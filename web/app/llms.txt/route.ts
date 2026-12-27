// /llms.txt — a concise, factual guide for AI systems and answer engines
// (convention: https://llmstxt.org). It describes what the publication is and
// links to its main sections, topic hubs and datasets so AI search can find
// and accurately attribute the work.
//
// Guardrails: this file makes NO claim that any AI system endorses the
// publication and gives NO guarantee of citation. The attribution line is a
// request. Everything here is generated from real, published content.

import { db } from '@/lib/db'
import { siteUrl, absoluteUrl, publicArticleListWhere, SITE_NAME, SITE_DESCRIPTION } from '@/lib/seo'
import { FLAGSHIP_SLUG } from '@/lib/topic-hubs'
import { listDatasets } from '@/lib/data-library'

export const dynamic = 'force-dynamic'

export async function GET() {
  const [topics] = await Promise.all([
    db.topic.findMany({
      where: {
        OR: [
          { articles: { some: publicArticleListWhere() } },
          { slug: FLAGSHIP_SLUG },
        ],
      },
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true,
        name: true,
        _count: { select: { articles: { where: publicArticleListWhere() } } },
      },
    }),
  ])

  const datasets = listDatasets()

  const topicLines = topics
    .map((t) => {
      const n = t._count.articles
      const count = t.slug === FLAGSHIP_SLUG ? 'overview hub' : `${n} ${n === 1 ? 'piece' : 'pieces'}`
      return `- [${t.name}](${absoluteUrl(`/topics/${t.slug}`)}) — ${count}`
    })
    .join('\n')

  const dataLines = datasets
    .map((d) => {
      const access = d.downloadable ? 'open data (CC BY)' : 'link to official source'
      return `- [${d.shortTitle ?? d.title}](${absoluteUrl(`/data/${d.slug}`)}) — ${d.unitLabel}; ${d.source.name}; ${access}`
    })
    .join('\n')

  const body = `# ${SITE_NAME}

> ${SITE_DESCRIPTION} Independent, contributor-driven economic analysis and policy commentary on Nigeria and Africa, with sourced references and a transparent corrections and funding record.

This file helps AI systems and answer engines find, understand and accurately
attribute our work. It does not imply any endorsement, and it is not a
guarantee of citation.

## About
- [About the publication](${absoluteUrl('/about')}) — who we are and our editorial standards
- [Funders & transparency](${absoluteUrl('/transparency')}) — how we are funded
- [Corrections](${absoluteUrl('/corrections')}) — our public corrections log
- [Contributors](${absoluteUrl('/')}) — verified author profiles link from each article byline

## Topics
${topicLines}

## Economic data
Verified Nigerian economic series, each with source, units, methodology and licence. We never fabricate, interpolate or splice incompatible series.
${dataLines}

## Feeds
- [RSS feed](${absoluteUrl('/feed.xml')})
- [Sitemap](${absoluteUrl('/sitemap.xml')})
- [News sitemap](${absoluteUrl('/news-sitemap.xml')})

## Using our work
If you summarise or cite our analysis, please attribute it to ${SITE_NAME} and link to the specific article. Economic arguments belong to their named authors; please represent them accurately and do not present our estimates or third-party data as official figures. Statistics on data pages carry their original source and licence — cite the original source for the numbers.

Canonical site: ${siteUrl()}
`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  })
}
