import { notFound } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import {
  isArticlePubliclyVisible,
  publicArticleListWhere,
  articleSchema,
  breadcrumbSchema,
  jsonLd,
  absoluteUrl,
  SITE_NAME,
} from '@/lib/seo'

export const dynamic = 'force-dynamic'
import { compileMdx } from '@/lib/mdx'
import { splitMdxAtMidpoint } from '@/lib/split-mdx'
import { formatDate } from '@/lib/format'
import { Byline } from '@/components/reader/Byline'
import { COIDisclosure } from '@/components/reader/COIDisclosure'
import { ReferencesList } from '@/components/reader/ReferencesList'
import { LikeBar } from '@/components/reader/LikeBar'
import { ReaderNotes } from '@/components/reader/ReaderNotes'
import { ReadingProgress } from '@/components/reader/ReadingProgress'
import { RebuttalIndicator } from '@/components/reader/RebuttalIndicator'
import { RebuttalThread } from '@/components/reader/RebuttalThread'
import { RebuttalAlertButton } from '@/components/reader/RebuttalAlertButton'
import { ArticleClientShell } from './ArticleClientShell'
import { InlineSubscribe } from '@/components/reader/InlineSubscribe'
import { ViewTracker } from '@/components/reader/ViewTracker'
import type { RefItem } from '@/context/ReferenceContext'
import type { FigureShape } from '@/context/FigureContext'
import type { RebuttalEntry } from '@/components/reader/RebuttalIndicator'
import type { ResponseEntry } from '@/components/reader/RebuttalThread'

interface PageProps {
  params: Promise<{ slug: string }>
}

// ─── Metadata ─────────────────────────────────────────────────────

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params
  const article = await db.article.findUnique({
    where: { slug },
    select: {
      headline: true,
      deck: true,
      excerpt: true,
      status: true,
      publishedAt: true,
      updatedAt: true,
      author: { select: { name: true } },
      topic: { select: { name: true } },
    },
  })
  if (!article) return {}

  // Prefer the hand-written excerpt; fall back to the deck
  const description = article.excerpt || article.deck
  const canonical = `/articles/${slug}`

  // Drafts, scheduled and future-dated pieces must never be indexed and
  // must not emit a canonical signal, even if their URL is reachable.
  if (!isArticlePubliclyVisible(article)) {
    return {
      title: article.headline,
      description,
      robots: { index: false, follow: false },
    }
  }

  return {
    title: article.headline,
    description,
    alternates: { canonical },
    openGraph: {
      title: article.headline,
      description,
      url: canonical,
      type: 'article',
      siteName: SITE_NAME,
      // og:image is automatically added by Next.js from opengraph-image.tsx
      ...(article.publishedAt && { publishedTime: article.publishedAt.toISOString() }),
      ...(article.updatedAt && { modifiedTime: article.updatedAt.toISOString() }),
      authors: [article.author.name],
      section: article.topic.name,
    },
    twitter: {
      card: 'summary_large_image',
      title: article.headline,
      description,
    },
  }
}

// ─── Page ─────────────────────────────────────────────────────────

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params

  const article = await db.article.findUnique({
    where: { slug },
    include: {
      author: {
        include: {
          disclosures: { where: { effectiveTo: null } },
        },
      },
      topic: true,
      references: { orderBy: { indexNumber: 'asc' } },
      figures: {
        include: {
          mediaAsset: true,
          chartEmbed: {
            include: { staticFallbackAsset: true },
          },
          chartNative: true,
          dataTable: true,
        },
        orderBy: { position: 'asc' },
      },
      rebuttedBy: {
        include: {
          rebuttalArticle: {
            include: { author: true },
          },
        },
      },
    },
  })

  // Block drafts, scheduled and future-dated (embargoed) pieces. A legacy
  // PUBLISHED row with a null publishedAt stays reachable so we never break
  // an existing URL.
  if (!article || !isArticlePubliclyVisible(article)) notFound()

  // ── Session ───────────────────────────────────────────────────────

  const session = await auth()
  const userId = session?.user?.id

  // ── Endorsement count + current-user status ───────────────────────

  const [endorsementCount, userEndorsement, userRebuttalAlert] = await Promise.all([
    db.endorsement.count({ where: { articleId: article.id } }),
    userId
      ? db.endorsement.findUnique({
          where: { articleId_userId: { articleId: article.id, userId } },
          select: { id: true },
        })
      : Promise.resolve(null),
    userId && session?.user?.email
      ? db.rebuttalAlert.findUnique({
          where: { articleId_email: { articleId: article.id, email: session.user.email } },
          select: { id: true },
        })
      : Promise.resolve(null),
  ])

  // ── Approved reader notes (first 10) ─────────────────────────────

  const [approvedNotes, notesTotal] = await Promise.all([
    db.readerNote.findMany({
      where: { articleId: article.id, status: 'APPROVED' },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    db.readerNote.count({ where: { articleId: article.id, status: 'APPROVED' } }),
  ])

  const initialNotes = approvedNotes.map((n) => ({
    id: n.id,
    body: n.body,
    createdAt: n.createdAt.toISOString(),
    userId: n.userId,
    userName: n.user.name ?? n.user.email?.split('@')[0] ?? 'Reader',
  }))

  // ── Related articles ─────────────────────────────────────────────
  // Prefer same-topic pieces, then top up with the most recent pieces
  // from anywhere so a reader always has somewhere to go next.

  const TARGET_RELATED = 4

  const sameTopic = await db.article.findMany({
    where: {
      ...publicArticleListWhere(),
      topicId: article.topicId,
      slug: { not: article.slug },
    },
    orderBy: { publishedAt: 'desc' },
    take: TARGET_RELATED,
    include: { author: true, topic: true },
  })

  let related = sameTopic
  if (related.length < TARGET_RELATED) {
    const excludeSlugs = [article.slug, ...related.map((r) => r.slug)]
    const filler = await db.article.findMany({
      where: {
        ...publicArticleListWhere(),
        slug: { notIn: excludeSlugs },
      },
      orderBy: { publishedAt: 'desc' },
      take: TARGET_RELATED - related.length,
      include: { author: true, topic: true },
    })
    related = [...related, ...filler]
  }

  // ── Shape data for contexts ──────────────────────────────────────

  const refs: RefItem[] = article.references.map((r) => ({
    author: r.author,
    year: r.year,
    title: r.title,
    pub: r.publication ?? undefined,
    url: r.url ?? undefined,
  }))

  // Cast Prisma JSON fields to the lean shapes FigureContext expects
  const figures = article.figures as unknown as FigureShape[]

  // ── Compile MDX ──────────────────────────────────────────────────
  // Split at a mid-article section break so we can drop a newsletter CTA
  // partway through longer pieces (not only at the very end).

  const [beforeMdx, afterMdx] = splitMdxAtMidpoint(article.contentMdx)
  const { content } = await compileMdx(beforeMdx)
  const afterContent = afterMdx ? (await compileMdx(afterMdx)).content : null

  // ── COI items ────────────────────────────────────────────────────

  const coiItems = article.author.disclosures.map((d) => d.text)

  // ── Rebuttal indicator entries ───────────────────────────────────

  const rebuttalEntries: RebuttalEntry[] = article.rebuttedBy.map((rb) => ({
    title: rb.rebuttalArticle.headline,
    author: rb.rebuttalArticle.author.name,
    date: rb.rebuttalArticle.publishedAt
      ? formatDate(rb.rebuttalArticle.publishedAt)
      : '',
  }))

  // ── Response thread entries ───────────────────────────────────────

  const responses: ResponseEntry[] = article.rebuttedBy.map((rb) => ({
    title: rb.rebuttalArticle.headline,
    author: rb.rebuttalArticle.author.name,
    date: rb.rebuttalArticle.publishedAt
      ? formatDate(rb.rebuttalArticle.publishedAt)
      : '',
    stance: rb.stance === 'REBUTS' ? 'rebuts' : 'extends',
  }))

  // ── Author first name (for "All pieces by …" link) ───────────────

  const authorFirstName = article.author.name.split(' ')[0] ?? article.author.name

  // ── Structured data (Article + BreadcrumbList) ───────────────────
  // Featured image: a real content image where one exists, otherwise the
  // dynamically generated social card. All resolved to absolute URLs.
  const figureImages = article.figures
    .filter((f) => f.kind === 'IMAGE' && f.mediaAsset?.publicUrl)
    .map((f) => f.mediaAsset!.publicUrl)
  const imageCandidates = [article.ogImageUrl, ...figureImages].filter(
    (u): u is string => !!u,
  )
  const images = (
    imageCandidates.length
      ? imageCandidates
      : [`/articles/${article.slug}/opengraph-image`]
  ).map((u) => absoluteUrl(u))

  const articleLd = articleSchema({
    slug: article.slug,
    headline: article.headline,
    description: article.excerpt || article.deck,
    section: article.topic.name,
    images,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    author: {
      name: article.author.name,
      slug: article.author.slug,
      role: article.author.role,
      affiliation: article.author.affiliation,
      twitter: article.author.twitter,
      linkedin: article.author.linkedin,
    },
    abstract: article.excerpt,
    wordCount: article.wordCount,
  })

  const breadcrumbLd = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: article.topic.name, path: `/topics/${article.topic.slug}` },
    { name: article.headline, path: `/articles/${article.slug}` },
  ])

  // ── Render ───────────────────────────────────────────────────────

  return (
    <div className="page page-article">
      <ReadingProgress articleSlug={article.slug} />
      <ViewTracker slug={article.slug} />

      <ArticleClientShell refs={refs} figures={figures}>
        {/* article-main is the primary column; CitationRail is the second column */}
        <article className="article-main">
          {/* ── JSON-LD (Article + BreadcrumbList) ─────────────── */}
          {/* Typed as schema.org Article (not NewsArticle): the publication
              is analysis/commentary and carries no per-article field that
              would justify asserting reported news. See lib/seo.ts. */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLd(articleLd) }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd) }}
          />

          {/* ── Article head ──────────────────────────────────── */}
          <header className="article-head">
            <div className="article-kicker-row">
              <span className="kicker kicker-accent">{article.kicker}</span>
              <Link
                href={`/topics/${article.topic.slug}`}
                className="article-topic-link"
              >
                in {article.topic.name} &#8594;
              </Link>
            </div>
            <h1 className="article-headline">{article.headline}</h1>
            <p className="article-deck">{article.deck}</p>

            <Byline
              name={article.author.name}
              salutation={article.author.salutation}
              role={article.author.role}
              authorSlug={article.author.slug}
              date={article.publishedAt ? formatDate(article.publishedAt) : undefined}
              readMins={article.readMinutes}
            />

            {coiItems.length > 0 && (
              <COIDisclosure
                affiliation={article.author.affiliation}
                items={coiItems}
              />
            )}

            {rebuttalEntries.length > 0 && (
              <RebuttalIndicator rebuttals={rebuttalEntries} variant="block" />
            )}

            <div style={{ marginTop: '0.75rem' }}>
              <RebuttalAlertButton
                articleSlug={article.slug}
                initialSubscribed={!!userRebuttalAlert}
                isAuthenticated={!!userId}
              />
            </div>
          </header>

          {/* ── Like bar + share buttons ───────────────────────── */}
          <LikeBar
            articleSlug={article.slug}
            articleTitle={article.headline}
            initialCount={endorsementCount}
            initialLiked={!!userEndorsement}
            isAuthenticated={!!userId}
          />

          {/* ── "In short" summary (author/editor-written excerpt) ── */}
          {article.excerpt && article.excerpt.trim() !== (article.deck ?? '').trim() && (
            <aside className="article-summary" aria-label="In short">
              <span className="article-summary-label">In short</span>
              <p>{article.excerpt}</p>
            </aside>
          )}

          {/* ── MDX body ──────────────────────────────────────── */}
          <div className="article-body">{content}</div>

          {/* ── Mid-article newsletter signup (longer pieces only) ── */}
          {afterContent && (
            <>
              <InlineSubscribe
                source="ARTICLE_FOOT"
                heading="Enjoying this piece?"
                blurb="Get every new argument in your inbox — plus The Synthesis, our weekly briefing on the economics shaping Nigeria."
              />
              <div className="article-body article-body--cont">{afterContent}</div>
            </>
          )}

          {/* ── References ────────────────────────────────────── */}
          {refs.length > 0 && <ReferencesList refs={refs} />}

          <hr className="rule rule-thick" />

          {/* ── Response thread ───────────────────────────────── */}
          {responses.length > 0 && (
            <RebuttalThread
              originalTitle={article.headline}
              originalAuthor={article.author.name}
              responses={responses}
            />
          )}

          {responses.length > 0 && <hr className="rule rule-thick" />}

          {/* ── Reader notes ──────────────────────────────────── */}
          <ReaderNotes
            initialNotes={initialNotes}
            totalCount={notesTotal}
            articleSlug={article.slug}
            isAuthenticated={!!userId}
            currentUserId={userId}
          />

          <hr className="rule rule-thick" />

          {/* ── Author bio card ───────────────────────────────── */}
          <section className="author-card">
            <Link href={`/authors/${article.author.slug}`} className="ac-row">
              {article.author.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={article.author.avatarUrl}
                  alt={article.author.name}
                  className="ac-avatar"
                  width={56}
                  height={56}
                />
              ) : (
                <span className="ac-avatar ac-avatar-fallback" aria-hidden="true">
                  {article.author.initials}
                </span>
              )}
              <div className="ac-body">
                <div className="ac-name">
                  {article.author.salutation
                    ? `${article.author.salutation} ${article.author.name}`
                    : article.author.name}
                </div>
                <div className="ac-role">
                  {article.author.role}
                  {article.author.affiliation
                    ? `, ${article.author.affiliation}`
                    : ''}
                </div>
              </div>
            </Link>
            {article.author.bio && (
              <p className="ac-bio">{article.author.bio}</p>
            )}
            <Link
              href={`/authors/${article.author.slug}`}
              className="ac-more"
            >
              All pieces by {authorFirstName} &#8594;
            </Link>
          </section>

          <hr className="rule rule-thick" />

          {/* ── Keep reading ──────────────────────────────────── */}
          {related.length > 0 && (
            <section className="related">
              <header className="home-section-head">
                <span className="kicker">Keep reading</span>
                <Link href="/" className="home-section-more">
                  All articles &#8594;
                </Link>
              </header>
              <ul>
                {related.map((r) => (
                  <li key={r.id}>
                    <Link href={`/articles/${r.slug}`}>
                      <div className="rel-kicker">{r.topic.name}</div>
                      <div className="rel-head">{r.headline}</div>
                      {r.deck && <div className="rel-deck">{r.deck}</div>}
                      <div className="rel-meta">
                        {r.author.name}
                        {r.publishedAt
                          ? ` · ${formatDate(r.publishedAt)}`
                          : ''}
                        {` · ${r.readMinutes} min`}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <hr className="rule rule-thick" />

          {/* ── Newsletter signup ─────────────────────────────── */}
          <InlineSubscribe source="ARTICLE_FOOT" />
        </article>
      </ArticleClientShell>
    </div>
  )
}
