import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { db } from '@/lib/db'
import { format } from 'date-fns'
import {
  publicArticleListWhere,
  personSchema,
  breadcrumbSchema,
  jsonLd,
  SITE_NAME,
} from '@/lib/seo'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ slug: string }>
}

// Plain-text, length-capped summary of a markdown bio for meta descriptions.
function bioSummary(bio: string | null | undefined, max = 160): string {
  if (!bio) return ''
  const plain = bio
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > max ? `${plain.slice(0, max - 1).trimEnd()}…` : plain
}

function orcidUrl(orcid: string): string {
  return `https://orcid.org/${orcid.replace(/^https?:\/\/orcid\.org\//, '')}`
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const author = await db.author.findUnique({
    where: { slug },
    select: { name: true, role: true, affiliation: true, affiliationPublic: true, bio: true, avatarUrl: true },
  })
  if (!author) return {}

  const roleLine = [author.role, author.affiliationPublic !== false ? author.affiliation : null]
    .filter(Boolean)
    .join(', ')
  const description =
    bioSummary(author.bio) ||
    (roleLine
      ? `${author.name} — ${roleLine}. Analysis and commentary for ${SITE_NAME}.`
      : `${author.name} — analysis and commentary for ${SITE_NAME}.`)
  const canonical = `/authors/${slug}`

  return {
    title: author.name,
    description,
    alternates: { canonical },
    openGraph: {
      title: author.name,
      description,
      url: canonical,
      type: 'profile',
      siteName: SITE_NAME,
      ...(author.avatarUrl ? { images: [author.avatarUrl] } : {}),
    },
    twitter: {
      card: author.avatarUrl ? 'summary' : 'summary_large_image',
      title: author.name,
      description,
    },
  }
}

export default async function AuthorPage({ params }: PageProps) {
  const { slug } = await params

  const author = await db.author.findUnique({
    where: { slug },
    include: {
      disclosures: { orderBy: { effectiveFrom: 'desc' } },
      articles: {
        where: publicArticleListWhere(),
        include: {
          topic: { select: { name: true, slug: true } },
          rebuttedBy: { select: { id: true } },
        },
        orderBy: { publishedAt: 'desc' },
      },
    },
  })

  if (!author) notFound()

  const currentDisclosures = author.disclosures.filter((d) => !d.effectiveTo)
  const formerDisclosures = author.disclosures.filter((d) => d.effectiveTo)

  // ── Derived expertise (REAL signal: topics the author has published in) ──
  const expertise: { slug: string; name: string }[] = []
  const seen = new Set<string>()
  for (const a of author.articles) {
    if (!seen.has(a.topic.slug)) {
      seen.add(a.topic.slug)
      expertise.push({ slug: a.topic.slug, name: a.topic.name })
    }
  }

  // Editor-entered research interests (verified; shown only when present)
  const interests = (author.researchInterests ?? '')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)

  const knowsAbout = Array.from(new Set([...expertise.map((e) => e.name), ...interests]))

  // Affiliation shown only with permission → never implies endorsement.
  const showAffiliation = !!author.affiliation && author.affiliationPublic !== false

  // Approved professional links (only those the contributor supplied).
  const links = [
    author.website ? { label: 'Website', href: author.website } : null,
    author.twitter
      ? { label: `@${author.twitter.replace(/^@/, '')}`, href: `https://twitter.com/${author.twitter.replace(/^@/, '')}` }
      : null,
    author.linkedin ? { label: 'LinkedIn', href: author.linkedin } : null,
    author.orcid ? { label: 'ORCID', href: orcidUrl(author.orcid) } : null,
  ].filter((l): l is { label: string; href: string } => l !== null)

  const displayName = author.salutation ? `${author.salutation} ${author.name}` : author.name

  // ── Structured data ───────────────────────────────────────────────
  const personLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: personSchema({
      name: author.name,
      slug,
      role: author.role,
      affiliation: author.affiliation,
      affiliationPublic: author.affiliationPublic,
      twitter: author.twitter,
      linkedin: author.linkedin,
      website: author.website,
      orcid: author.orcid,
      credentials: author.credentials,
      bio: bioSummary(author.bio, 300),
      imageUrl: author.avatarUrl,
      knowsAbout,
    }),
  }
  const breadcrumbLd = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: author.name, path: `/authors/${slug}` },
  ])

  return (
    <div className="page page-topic">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(personLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd) }} />

      {/* ── Identity header ──────────────────────────────────────── */}
      <header className="author-profile">
        <div className="ap-head">
          {author.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={author.avatarUrl} alt="" className="ap-avatar" width={96} height={96} />
          ) : (
            <span className="ap-avatar ap-avatar-fallback" aria-hidden="true">{author.initials}</span>
          )}
          <div className="ap-identity">
            <span className="kicker kicker-accent">Contributor</span>
            <h1 className="ap-name">{displayName}</h1>
            <p className="ap-role">
              {author.role}
              {showAffiliation && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{author.affiliation}</span>
                </>
              )}
            </p>
            {author.credentials && <p className="ap-cred">{author.credentials}</p>}
          </div>
        </div>

        {author.bio && <p className="ap-bio">{author.bio}</p>}

        {/* Approved professional links */}
        {links.length > 0 && (
          <ul className="ap-links" aria-label="Professional links">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="ap-link" target="_blank" rel="noopener noreferrer me">
                  {l.label}<span className="ap-link-ext" aria-hidden="true"> ↗</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      {/* ── Expertise & research interests ───────────────────────── */}
      {(expertise.length > 0 || interests.length > 0) && (
        <section className="ap-section" aria-labelledby="ap-expertise-h">
          <h2 id="ap-expertise-h" className="home-section-title">Areas of expertise</h2>
          {expertise.length > 0 && (
            <div className="ap-chips">
              {expertise.map((e) => (
                <Link key={e.slug} href={`/topics/${e.slug}`} className="ap-chip">{e.name}</Link>
              ))}
            </div>
          )}
          {interests.length > 0 && (
            <p className="ap-interests">
              <span className="ap-interests-label">Research interests:</span> {interests.join(' · ')}
            </p>
          )}
        </section>
      )}

      {/* ── COI disclosures ──────────────────────────────────────── */}
      {author.disclosures.length > 0 && (
        <section className="ap-section" aria-labelledby="ap-coi-h">
          <h2 id="ap-coi-h" className="home-section-title">Conflicts of interest</h2>
          {currentDisclosures.length > 0 && (
            <ul className="ap-coi-list">
              {currentDisclosures.map((d) => (
                <li key={d.id} className="ap-coi-item">
                  <span className="ap-coi-when">Current · from {format(new Date(d.effectiveFrom), 'MMM yyyy')}</span>
                  {d.text}
                </li>
              ))}
            </ul>
          )}
          {formerDisclosures.length > 0 && (
            <ul className="ap-coi-list">
              {formerDisclosures.map((d) => (
                <li key={d.id} className="ap-coi-item ap-coi-former">
                  <span className="ap-coi-when">
                    Former · {format(new Date(d.effectiveFrom), 'MMM yyyy')} – {d.effectiveTo ? format(new Date(d.effectiveTo), 'MMM yyyy') : ''}
                  </span>
                  {d.text}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <hr className="rule rule-thick" />

      {/* ── Published articles ───────────────────────────────────── */}
      <section aria-labelledby="ap-pieces-h">
        <div className="home-section-head">
          <h2 id="ap-pieces-h" className="home-section-title">
            Published analysis
            <span className="ap-count"> · {author.articles.length}</span>
          </h2>
        </div>
        {author.articles.length === 0 && (
          <p className="ap-empty">No published articles yet.</p>
        )}
        <ol className="topic-list">
          {author.articles.map((a, i) => (
            <li key={a.id}>
              <div className="tl-num">{String(i + 1).padStart(2, '0')}</div>
              <div className="tl-body">
                <div className="tl-kicker">{a.topic.name}</div>
                <Link href={`/articles/${a.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <h3 className="tl-head">{a.headline}</h3>
                </Link>
                {a.deck && <p className="tl-deck">{a.deck}</p>}
                <div className="tl-meta">
                  {a.publishedAt && <span>{format(new Date(a.publishedAt), 'dd MMM yyyy')}</span>}
                  {a.publishedAt && <span aria-hidden="true">·</span>}
                  <span>{a.readMinutes} min</span>
                  {a.rebuttedBy.length > 0 && <span className="rb-pill">&#8644; Rebutted</span>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
