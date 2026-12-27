import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { Prisma } from '@prisma/client'
import Link from 'next/link'
import { db } from '@/lib/db'
import { format } from 'date-fns'
import {
  publicArticleListWhere,
  breadcrumbSchema,
  jsonLd,
  absoluteUrl,
  SITE_NAME,
} from '@/lib/seo'
import { getTopicHub, FLAGSHIP_SLUG } from '@/lib/topic-hubs'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 10

// Shared article shape for hub lists (one definition → identical types for
// both the per-topic query and the flagship aggregate query).
const articleListSelect = {
  id: true, slug: true, kicker: true, headline: true, deck: true,
  publishedAt: true, readMinutes: true, wordCount: true, viewCount: true,
  author: { select: { name: true, slug: true } },
  _count: { select: { references: true, figures: true, rebuttedBy: true, endorsements: true } },
} satisfies Prisma.ArticleSelect

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string }>
}

function parsePage(raw: string | undefined): number {
  const n = parseInt(raw ?? '1', 10)
  return Number.isFinite(n) && n > 0 ? n : 1
}

// Composite "foundational" score from real signals only (no fabrication).
function foundationalScore(a: {
  wordCount: number
  viewCount: number
  _count: { references: number; figures: number; rebuttedBy: number; endorsements: number }
}): number {
  return (
    a.wordCount +
    a._count.references * 120 +
    a._count.figures * 150 +
    a._count.rebuttedBy * 220 +
    a._count.endorsements * 40 +
    a.viewCount * 8
  )
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const { page: pageRaw } = await searchParams
  const page = parsePage(pageRaw)

  const topic = await db.topic.findUnique({
    where: { slug },
    select: {
      name: true,
      description: true,
      _count: { select: { articles: { where: publicArticleListWhere() } } },
    },
  })
  if (!topic) return {}

  const hub = getTopicHub(slug)
  const intro = topic.description ?? hub?.intro
  const description =
    intro ?? `Economic analysis and commentary on ${topic.name} from ${SITE_NAME}.`
  const canonical = page > 1 ? `/topics/${slug}?page=${page}` : `/topics/${slug}`
  // The flagship aggregates site-wide analysis, so it is never "empty".
  const isEmpty = topic._count.articles === 0 && slug !== FLAGSHIP_SLUG

  return {
    title: page > 1 ? `${topic.name} — page ${page}` : topic.name,
    description,
    alternates: { canonical },
    // Empty hubs must never be indexed as thin pages.
    ...(isEmpty ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: topic.name,
      description,
      url: canonical,
      type: 'website',
      siteName: SITE_NAME,
    },
  }
}

export default async function TopicPage({ params, searchParams }: PageProps) {
  const { slug } = await params
  const { page: pageRaw } = await searchParams
  const page = parsePage(pageRaw)

  const isFlagship = slug === FLAGSHIP_SLUG

  const [topic, allTopics] = await Promise.all([
    db.topic.findUnique({
      where: { slug },
      include: {
        articles: {
          where: publicArticleListWhere(),
          orderBy: { publishedAt: 'desc' },
          select: articleListSelect,
        },
      },
    }),
    db.topic.findMany({
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true, name: true,
        _count: { select: { articles: { where: publicArticleListWhere() } } },
      },
    }),
  ])

  if (!topic) notFound()

  const hub = getTopicHub(slug)
  const intro = topic.description ?? hub?.intro

  // The flagship hub has no directly-assigned articles; it curates the most
  // significant analysis from across the whole publication.
  const articles = isFlagship
    ? await db.article.findMany({
        where: publicArticleListWhere(),
        orderBy: { publishedAt: 'desc' },
        take: 40,
        select: articleListSelect,
      })
    : topic.articles
  const isEmpty = articles.length === 0

  // ── Foundational pick (real signals; optional config override) ────
  const foundational =
    (hub?.foundationalSlug && articles.find((a) => a.slug === hub.foundationalSlug)) ||
    (articles.length > 0
      ? [...articles].sort((x, y) => foundationalScore(y) - foundationalScore(x))[0]
      : null)

  // Remaining pieces (chronological) feed the paginated "All analysis" list.
  const rest = articles.filter((a) => a.id !== foundational?.id)
  const totalPages = Math.max(1, Math.ceil(rest.length / PAGE_SIZE))
  if (page > totalPages && page > 1) notFound()
  const pageItems = rest.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // ── Related topics (only those with published content) ────────────
  const countBySlug = new Map(allTopics.map((t) => [t.slug, t._count.articles]))
  const nameBySlug = new Map(allTopics.map((t) => [t.slug, t.name]))
  const relatedTopics = (hub?.related ?? [])
    .filter((s) => s !== slug && (countBySlug.get(s) ?? 0) > 0)
    .map((s) => ({ slug: s, name: nameBySlug.get(s) ?? s }))

  const primaryData = hub?.primaryData ?? []

  // Sub-nav: only topics that have content (plus the current one).
  const navTopics = allTopics.filter((t) => t._count.articles > 0 || t.slug === slug)

  // ── Structured data ───────────────────────────────────────────────
  const canonicalPath = page > 1 ? `/topics/${slug}?page=${page}` : `/topics/${slug}`
  const breadcrumbLd = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: topic.name, path: `/topics/${slug}` },
  ])
  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: topic.name,
    ...(intro ? { description: intro } : {}),
    url: absoluteUrl(canonicalPath),
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: absoluteUrl('/') },
    ...(articles.length > 0 && {
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: articles.map((a, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: absoluteUrl(`/articles/${a.slug}`),
          name: a.headline,
        })),
      },
    }),
  }

  function meta(a: (typeof articles)[number]) {
    return (
      <div className="tl-meta">
        <span>{a.author.name}</span>
        <span aria-hidden="true">·</span>
        {a.publishedAt && <span>{format(new Date(a.publishedAt), 'dd MMM yyyy')}</span>}
        {a.publishedAt && <span aria-hidden="true">·</span>}
        <span>{a.readMinutes} min</span>
        {a._count.rebuttedBy > 0 && (
          <span className="rb-pill">&#8644; Rebutted {a._count.rebuttedBy}</span>
        )}
      </div>
    )
  }

  return (
    <div className="page page-topic">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(collectionLd) }} />

      {/* ── Header: intro + count + sub-nav ──────────────────────── */}
      <header className="topic-head">
        <span className="kicker kicker-accent">{isFlagship ? 'Overview' : 'Topic hub'}</span>
        <h1 className="topic-title">{topic.name}</h1>
        {intro && <p className="topic-intro">{intro}</p>}
        <p className="topic-count">
          {articles.length === 0
            ? 'Coverage developing'
            : `${articles.length} ${articles.length === 1 ? 'piece' : 'pieces'} published`}
          {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ''}
        </p>
        <nav className="topic-filters" aria-label="Topics with coverage">
          {navTopics.map((t) => (
            <Link
              key={t.slug}
              href={`/topics/${t.slug}`}
              className={`topic-filter${t.slug === slug ? ' active' : ''}`}
            >
              {t.name}
            </Link>
          ))}
        </nav>
      </header>

      {/* ── Empty hub: graceful, non-thin, noindex (set in metadata) ─ */}
      {isEmpty ? (
        <section className="hub-stub" aria-label="Coverage developing">
          <p className="hub-stub-lede">
            We haven’t published in this area yet. It’s an active commissioning priority.
          </p>
          <Link href="/contribute" className="hub-stub-cta">Pitch analysis on this topic &#8594;</Link>
          {(relatedTopics.length > 0 || primaryData.length > 0) && (
            <div className="hub-rails">
              {relatedTopics.length > 0 && (
                <RelatedRail topics={relatedTopics} />
              )}
              {primaryData.length > 0 && <DataRail sources={primaryData} />}
            </div>
          )}
        </section>
      ) : (
        <div className="hub-grid">
          <div className="hub-main">
            {/* Foundational "Start here" — page 1 only */}
            {page === 1 && foundational && (
              <section className="hub-foundational" aria-labelledby="hub-found-h">
                <h2 id="hub-found-h" className="home-section-title accent">Start here</h2>
                <Link href={`/articles/${foundational.slug}`} className="hf-card">
                  <span className="hf-kicker">{foundational.kicker}</span>
                  <h3 className="hf-head">{foundational.headline}</h3>
                  {foundational.deck && <p className="hf-deck">{foundational.deck}</p>}
                  {meta(foundational)}
                </Link>
              </section>
            )}

            {/* All analysis (paginated) */}
            {pageItems.length > 0 && (
              <section aria-labelledby="hub-all-h">
                <h2 id="hub-all-h" className="home-section-title">
                  {page === 1 ? 'More analysis' : 'Analysis'}
                </h2>
                <ol className="topic-list" start={(page - 1) * PAGE_SIZE + 1}>
                  {pageItems.map((a, i) => (
                    <li key={a.id}>
                      <div className="tl-num">
                        {String((page - 1) * PAGE_SIZE + i + 1).padStart(2, '0')}
                      </div>
                      <div className="tl-body">
                        <div className="tl-kicker">{a.kicker}</div>
                        <Link href={`/articles/${a.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                          <h3 className="tl-head">{a.headline}</h3>
                        </Link>
                        {a.deck && <p className="tl-deck">{a.deck}</p>}
                        {meta(a)}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Crawlable pagination */}
            {totalPages > 1 && (
              <nav className="hub-pagination" aria-label="Topic pagination">
                {page > 1 && (
                  <Link
                    rel="prev"
                    className="pg-link"
                    href={page - 1 === 1 ? `/topics/${slug}` : `/topics/${slug}?page=${page - 1}`}
                  >
                    &#8592; Newer
                  </Link>
                )}
                <span className="pg-nums">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                    <Link
                      key={n}
                      href={n === 1 ? `/topics/${slug}` : `/topics/${slug}?page=${n}`}
                      className={`pg-num${n === page ? ' pg-current' : ''}`}
                      aria-current={n === page ? 'page' : undefined}
                    >
                      {n}
                    </Link>
                  ))}
                </span>
                {page < totalPages && (
                  <Link rel="next" className="pg-link" href={`/topics/${slug}?page=${page + 1}`}>
                    Older &#8594;
                  </Link>
                )}
              </nav>
            )}
          </div>

          {/* Aside: related topics + primary data */}
          <aside className="hub-aside">
            {relatedTopics.length > 0 && <RelatedRail topics={relatedTopics} />}
            {primaryData.length > 0 && <DataRail sources={primaryData} />}
          </aside>
        </div>
      )}
    </div>
  )
}

function RelatedRail({ topics }: { topics: { slug: string; name: string }[] }) {
  return (
    <section className="hub-rail" aria-labelledby="hub-related-h">
      <h2 id="hub-related-h" className="home-section-title">Related topics</h2>
      <ul className="related-list">
        {topics.map((t) => (
          <li key={t.slug}>
            <Link href={`/topics/${t.slug}`} className="related-link">{t.name}</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DataRail({ sources }: { sources: { label: string; url: string }[] }) {
  return (
    <section className="hub-rail" aria-labelledby="hub-data-h">
      <h2 id="hub-data-h" className="home-section-title">Primary data &amp; sources</h2>
      <ul className="data-list">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} className="data-link" target="_blank" rel="noopener noreferrer">
              {s.label}
              <span className="data-ext" aria-hidden="true"> &#8599;</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="data-note">Official sources. We link to the record; figures belong to the source.</p>
    </section>
  )
}
