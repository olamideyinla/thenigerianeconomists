import Link from 'next/link'
import type { Metadata } from 'next'
import type { FigureKind } from '@prisma/client'
import { format } from 'date-fns'
import { db } from '@/lib/db'
import { publicArticleListWhere, SITE_NAME } from '@/lib/seo'
import { InlineSubscribe } from '@/components/reader/InlineSubscribe'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} — Rigorous economics on Nigeria and Africa`,
  },
  alternates: {
    canonical: '/',
    types: {
      'application/rss+xml': [{ url: '/feed.xml', title: `${SITE_NAME} — RSS` }],
    },
  },
}

// ── Data figure kinds that count as original data/research ──────────────────────
const DATA_FIGURE_KINDS: FigureKind[] = ['CHART_NATIVE', 'CHART_EMBED', 'TABLE', 'MAP']

// ── Intro extraction ──────────────────────────────────────────────────────────

/**
 * Extract the first prose paragraph from MDX source, stripping inline markdown.
 * Used as a fallback when `excerpt` is not set.
 */
function extractIntro(mdx: string): string {
  const lines = mdx.split('\n')
  const para: string[] = []
  let capturing = false

  for (const line of lines) {
    const t = line.trim()
    if (!t) {
      if (capturing) break
      continue
    }
    if (
      t.startsWith('import ') || t.startsWith('export ') ||
      t.startsWith('#') || t.startsWith('>') || t.startsWith('!') ||
      t.startsWith('<') || t.startsWith(':::') || t.startsWith('::') ||
      t.startsWith('---') || t.startsWith('```') || t.startsWith('|') ||
      t.startsWith('- ') || t.startsWith('* ') || /^\d+\. /.test(t)
    ) {
      if (capturing) break
      continue
    }
    capturing = true
    para.push(t)
  }

  return para.join(' ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/_{1,2}([^_]+)_{1,2}/g, '$1')
    .trim()
}

function getIntro(article: { excerpt: string | null; contentMdx: string }): string {
  return article.excerpt || extractIntro(article.contentMdx)
}

function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return ''
  return format(new Date(d), 'dd MMM yyyy')
}

function fmtWeekOf(d: Date | string | null | undefined): string {
  if (!d) return ''
  return format(new Date(d), 'd MMM yyyy')
}

function stanceClass(stance: string): 'rebuts' | 'extends' {
  return stance === 'REBUTS' ? 'rebuts' : 'extends'
}

function stanceLabel(stance: string): string {
  return stance === 'REBUTS' ? 'Rebuts' : 'Extends'
}

export default async function HomePage() {
  const now = new Date()
  const gate = publicArticleListWhere(now)

  // ── Data queries (parallel) ─────────────────────────────────────────
  const [
    latestSynthesis,
    feed,
    debateArticles,
    topics,
    economists,
    dataArticles,
    mostRead,
  ] = await Promise.all([
    db.synthesis.findFirst({
      where: { publishedAt: { not: null, lte: now } },
      orderBy: { publishedAt: 'desc' },
      include: { editor: true, articles: true },
    }),
    // Lead + latest (needs intro text, so pull contentMdx/excerpt)
    db.article.findMany({
      where: gate,
      orderBy: { publishedAt: 'desc' },
      take: 7,
      select: {
        id: true, slug: true, kicker: true, headline: true, deck: true,
        excerpt: true, contentMdx: true, publishedAt: true, readMinutes: true,
        author: { select: { name: true, slug: true } },
        topic: { select: { name: true, slug: true } },
        _count: { select: { endorsements: true } },
        rebuttedBy: { select: { id: true } },
      },
    }),
    // Policy debates: articles that have drawn responses
    db.article.findMany({
      where: { ...gate, rebuttedBy: { some: {} } },
      orderBy: { publishedAt: 'desc' },
      take: 3,
      select: {
        id: true, slug: true, headline: true,
        author: { select: { name: true } },
        rebuttedBy: {
          select: {
            rebuttalArticleId: true, stance: true,
            rebuttalArticle: {
              select: { headline: true, author: { select: { name: true } } },
            },
          },
        },
      },
    }),
    // Topics with at least one published piece
    db.topic.findMany({
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true, name: true, description: true,
        _count: { select: { articles: { where: { status: 'PUBLISHED' } } } },
      },
    }),
    // Featured economists: verified contributors with published analysis
    db.author.findMany({
      where: { articles: { some: gate } },
      orderBy: { articles: { _count: 'desc' } },
      take: 6,
      select: {
        slug: true, name: true, salutation: true, initials: true,
        role: true, affiliation: true, avatarUrl: true, isStaff: true,
        _count: { select: { articles: { where: { status: 'PUBLISHED' } } } },
      },
    }),
    // Data & research: analysis backed by original charts / tables / maps
    db.article.findMany({
      where: { ...gate, figures: { some: { kind: { in: DATA_FIGURE_KINDS } } } },
      orderBy: { publishedAt: 'desc' },
      take: 4,
      select: {
        id: true, slug: true, headline: true,
        topic: { select: { name: true, slug: true } },
        author: { select: { name: true } },
        figures: { where: { kind: { in: DATA_FIGURE_KINDS } }, select: { kind: true } },
      },
    }),
    // Most read: real view-count analytics only (never fabricated)
    db.article.findMany({
      where: { ...gate, viewCount: { gt: 0 } },
      orderBy: { viewCount: 'desc' },
      take: 5,
      select: {
        id: true, slug: true, headline: true, viewCount: true,
        topic: { select: { name: true, slug: true } },
        author: { select: { name: true } },
      },
    }),
  ])

  const lead = feed[0]
  const latest = feed.slice(1, 7)
  const leadIntro = lead ? getIntro(lead) : null

  const visibleTopics = topics.filter((t) => t._count.articles > 0)
  // Only surface "Most read" when there is enough genuine analytics to rank.
  const showMostRead = mostRead.length >= 3

  return (
    <div className="page page-home">

      {/* Issue strip — brand identity */}
      <div className="issue-strip">
        <span className="kicker">
          {latestSynthesis
            ? `Issue ${latestSynthesis.issueNumber} · Week of ${fmtWeekOf(latestSynthesis.weekOf)}`
            : SITE_NAME}
        </span>
        <Link href="/synthesis" className="issue-link">The Synthesis &#8594;</Link>
      </div>

      {/* ── 1 · Lead Analysis ──────────────────────────────────────── */}
      {lead && (
        <section aria-labelledby="lead-h">
          <Link href={`/articles/${lead.slug}`} className="lead-card-link">
            <article className="lead-card">
              <span className="kicker kicker-accent">{lead.topic.name} · Lead analysis</span>
              <div className="lead-grid">
                <h1 id="lead-h" className="lead-headline">{lead.headline}</h1>
                <div className="lead-aside">
                  <p className="lead-deck">{lead.deck}</p>
                  <div className="lead-meta">
                    <span className="lead-author">{lead.author.name}</span>
                    <span aria-hidden="true">&#xB7;</span>
                    <span>{fmtDate(lead.publishedAt)}</span>
                    <span aria-hidden="true">&#xB7;</span>
                    <span>{lead.readMinutes} min</span>
                    {lead._count.endorsements > 0 && (
                      <>
                        <span aria-hidden="true">&#xB7;</span>
                        <span className="lead-likes" title="Endorsements">
                          &#9825; {lead._count.endorsements.toLocaleString('en-NG')}
                        </span>
                      </>
                    )}
                  </div>
                  {leadIntro && <p className="lead-intro">{leadIntro}</p>}
                  {lead.rebuttedBy.length > 0 && (
                    <span className="rb-inline">
                      <span className="rb-glyph" aria-hidden="true">&#8644;</span>
                      Rebutted by {lead.rebuttedBy.length}
                    </span>
                  )}
                </div>
              </div>
            </article>
          </Link>
        </section>
      )}

      {/* ── 2 · Latest Analysis ────────────────────────────────────── */}
      {latest.length > 0 && (
        <>
          <hr className="rule rule-thick" />
          <section className="home-list" aria-labelledby="latest-h">
            <header className="home-section-head">
              <h2 id="latest-h" className="home-section-title">Latest analysis</h2>
            </header>
            <ul>
              {latest.map((a) => (
                <li key={a.id}>
                  <Link href={`/articles/${a.slug}`}>
                    <div className="hl-kicker">{a.topic.name}</div>
                    <h3 className="hl-head">
                      {a.headline}
                      {a.rebuttedBy.length > 0 && (
                        <span className="rb-pill">&nbsp;&#8644; Rebutted</span>
                      )}
                    </h3>
                    {a.deck && <div className="hl-deck">{a.deck}</div>}
                    <div className="hl-meta">
                      {a.author.name}&nbsp;·&nbsp;{fmtDate(a.publishedAt)}&nbsp;·&nbsp;{a.readMinutes} min
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* ── 3 · Economic Policy Debates ────────────────────────────── */}
      {debateArticles.length > 0 && (
        <>
          <hr className="rule rule-thick" />
          <section className="home-debates" aria-labelledby="debates-h">
            <header className="home-section-head">
              <h2 id="debates-h" className="home-section-title accent">Economic policy debates</h2>
              <Link href="/rebuttals" className="home-section-more">Rebuttal index &#8594;</Link>
            </header>
            <ul className="debates-list">
              {debateArticles.map((a) => (
                <li key={a.id} className="debate-row">
                  <div className="debate-glyph" aria-hidden="true">&#8644;</div>
                  <div className="debate-body">
                    <Link href={`/articles/${a.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                      <h3 className="debate-title">{a.headline}</h3>
                    </Link>
                    <div className="debate-meta">
                      {a.author.name}&nbsp;·&nbsp;
                      <span className="debate-rebutters">
                        {a.rebuttedBy.length} {a.rebuttedBy.length === 1 ? 'response' : 'responses'}
                      </span>
                    </div>
                    <ul className="debate-responses">
                      {a.rebuttedBy.map((rb) => (
                        <li key={rb.rebuttalArticleId}>
                          <span className={`debate-stance ${stanceClass(rb.stance)}`}>
                            {stanceLabel(rb.stance)}
                          </span>
                          <span className="debate-r-title">{rb.rebuttalArticle.headline}</span>
                          <span className="debate-r-author">{rb.rebuttalArticle.author.name}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* ── 4 · Explore Topics ─────────────────────────────────────── */}
      {visibleTopics.length > 0 && (
        <>
          <hr className="rule rule-thick" />
          <section aria-labelledby="topics-h">
            <header className="home-section-head">
              <h2 id="topics-h" className="home-section-title">Explore topics</h2>
            </header>
            <nav className="topic-grid" aria-label="Browse analysis by topic">
              {visibleTopics.map((t) => (
                <Link key={t.slug} href={`/topics/${t.slug}`} className="topic-chip">
                  <span className="tc-name">{t.name}</span>
                  {t.description && <span className="tc-desc">{t.description}</span>}
                  <span className="tc-count">
                    {t._count.articles} {t._count.articles === 1 ? 'piece' : 'pieces'}
                  </span>
                </Link>
              ))}
            </nav>
          </section>
        </>
      )}

      {/* ── 5 · The Synthesis (newsletter) ─────────────────────────── */}
      <hr className="rule rule-thick" />
      <section className="home-synth" aria-labelledby="synth-h">
        <div className="home-synth-inner">
          <div className="hs-lead">
            <span className="kicker kicker-accent">The Synthesis</span>
            <h2 id="synth-h" className="hs-title">One rigorous briefing, every week.</h2>
            <p className="hs-blurb">
              The arguments, the data, and the best of our recent writing on the economics
              shaping Nigeria &#8212; distilled into a single email.
            </p>
            {latestSynthesis && (
              <Link href={`/synthesis/${latestSynthesis.slug}`} className="hs-issue">
                Read Issue {latestSynthesis.issueNumber}
                {latestSynthesis.weekOf ? ` · Week of ${fmtWeekOf(latestSynthesis.weekOf)}` : ''} &#8594;
              </Link>
            )}
          </div>
          <div className="hs-form">
            <InlineSubscribe
              source="HOMEPAGE"
              heading="Subscribe to The Synthesis"
              blurb="Free. One email a week. Unsubscribe in a click."
            />
          </div>
        </div>
      </section>

      {/* ── 6 · Featured Economists ────────────────────────────────── */}
      {economists.length > 0 && (
        <>
          <hr className="rule rule-thick" />
          <section aria-labelledby="econ-h">
            <header className="home-section-head">
              <h2 id="econ-h" className="home-section-title">Featured economists</h2>
            </header>
            <ul className="econ-grid">
              {economists.map((e) => (
                <li key={e.slug}>
                  <Link href={`/authors/${e.slug}`} className="econ-card">
                    {e.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={e.avatarUrl} alt="" className="econ-avatar" width={48} height={48} />
                    ) : (
                      <span className="econ-avatar econ-avatar-fallback" aria-hidden="true">
                        {e.initials}
                      </span>
                    )}
                    <span className="econ-body">
                      <span className="econ-name">
                        {e.salutation ? `${e.salutation} ${e.name}` : e.name}
                        {e.isStaff && <span className="econ-badge" title="Verified staff contributor">Staff</span>}
                      </span>
                      <span className="econ-role">{e.role}{e.affiliation ? `, ${e.affiliation}` : ''}</span>
                      <span className="econ-count">
                        {e._count.articles} {e._count.articles === 1 ? 'piece' : 'pieces'}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* ── 7 · Data & Research ────────────────────────────────────── */}
      {dataArticles.length > 0 && (
        <>
          <hr className="rule rule-thick" />
          <section aria-labelledby="data-h">
            <header className="home-section-head">
              <h2 id="data-h" className="home-section-title">Data &amp; research</h2>
            </header>
            <p className="home-section-lede">
              Analysis built on original charts, tables and sourced datasets &#8212; every figure
              carries its provenance.
            </p>
            <ul className="data-grid">
              {dataArticles.map((a) => (
                <li key={a.id}>
                  <Link href={`/articles/${a.slug}`} className="data-card">
                    <span className="data-kicker">
                      <span className="data-glyph" aria-hidden="true">&#9638;</span>
                      {a.topic.name}
                    </span>
                    <h3 className="data-head">{a.headline}</h3>
                    <span className="data-meta">
                      {a.figures.length} {a.figures.length === 1 ? 'exhibit' : 'exhibits'}&nbsp;·&nbsp;{a.author.name}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* ── 8 · Most Read (real analytics only) ────────────────────── */}
      {showMostRead && (
        <>
          <hr className="rule rule-thick" />
          <section aria-labelledby="mostread-h">
            <header className="home-section-head">
              <h2 id="mostread-h" className="home-section-title">Most read</h2>
            </header>
            <ol className="mostread-list">
              {mostRead.map((a, i) => (
                <li key={a.id} className="mr-row">
                  <span className="mr-rank" aria-hidden="true">{i + 1}</span>
                  <Link href={`/articles/${a.slug}`} className="mr-link">
                    <h3 className="mr-head">{a.headline}</h3>
                    <span className="mr-meta">
                      {a.topic.name}&nbsp;·&nbsp;{a.author.name}&nbsp;·&nbsp;
                      <span className="mr-reads">
                        {a.viewCount.toLocaleString('en-NG')} {a.viewCount === 1 ? 'read' : 'reads'}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}

      {/* ── 9 · Contribute ─────────────────────────────────────────── */}
      <hr className="rule rule-thick" />
      <section className="home-contribute" aria-labelledby="contribute-h">
        <span className="kicker">Write for us</span>
        <h2 id="contribute-h">Have an argument worth making?</h2>
        <p>
          We publish original, rigorous economic analysis from economists, policy researchers
          and practitioners working on Nigeria and Africa. Pitches are read by our editors.
        </p>
        <Link href="/contribute" className="home-contribute-cta">Submit your analysis &#8594;</Link>
      </section>

    </div>
  )
}
