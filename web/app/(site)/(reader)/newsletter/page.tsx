import type { Metadata } from 'next'
import Link from 'next/link'
import { format } from 'date-fns'
import { db } from '@/lib/db'
import { SITE_NAME } from '@/lib/seo'
import { NewsletterForm } from './NewsletterForm'

export const dynamic = 'force-dynamic'

const DESCRIPTION =
  'The Synthesis: one rigorous economics briefing a week — the arguments, data and best writing shaping Nigeria. Free, double opt-in, unsubscribe anytime.'

export const metadata: Metadata = {
  title: 'The Synthesis — our weekly newsletter',
  description: DESCRIPTION,
  alternates: { canonical: '/newsletter' },
  openGraph: {
    title: `The Synthesis | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: '/newsletter',
    type: 'website',
    siteName: SITE_NAME,
  },
}

export default async function NewsletterPage() {
  // Real past issues (published, not future-dated) — never a fabricated list.
  const now = new Date()
  const issues = await db.synthesis.findMany({
    where: { publishedAt: { not: null, lte: now } },
    orderBy: { publishedAt: 'desc' },
    take: 6,
    select: {
      slug: true,
      title: true,
      issueNumber: true,
      publishedAt: true,
      _count: { select: { articles: true } },
    },
  })

  return (
    <div className="page page-newsletter">
      <header className="news-head">
        <span className="kicker kicker-accent">The weekly letter</span>
        <h1 className="news-title">A serious economics letter, every week.</h1>
        <p className="news-deck">
          One synthesis. The week&#8217;s most important arguments, the data behind them, and one
          chart that matters. No summaries of what you already read.
        </p>
      </header>

      {/* What you get — concrete, honest benefits */}
      <section className="news-benefits" aria-label="What you get">
        <ul>
          <li><strong>One email a week.</strong> A single edited briefing, not a firehose.</li>
          <li><strong>Argument, not aggregation.</strong> Our editors&#8217; synthesis of the debates shaping Nigeria&#8217;s economy.</li>
          <li><strong>The data that matters.</strong> The week&#8217;s key chart, with its source.</li>
          <li><strong>No noise.</strong> No spam, no selling your email, unsubscribe in one click.</li>
        </ul>
      </section>

      <NewsletterForm source="HOMEPAGE" />

      <hr className="rule rule-thick" />

      {/* Real archive — links to the published issues */}
      <section className="news-archive" aria-labelledby="news-archive-h">
        <div className="home-section-head">
          <h2 id="news-archive-h" className="kicker">Recent letters</h2>
          <Link href="/synthesis" className="home-section-more">All issues &#8594;</Link>
        </div>
        {issues.length === 0 ? (
          <p className="news-fine" style={{ marginTop: 12 }}>
            The first issues are on their way — subscribe to get them as they publish.
          </p>
        ) : (
          <ul>
            {issues.map((s) => (
              <li key={s.slug}>
                <Link href={`/synthesis/${s.slug}`} className="na-link">
                  <span className="na-date">
                    {s.publishedAt ? format(new Date(s.publishedAt), 'dd MMM yyyy') : ''}
                  </span>
                  <span className="na-title">
                    No.&nbsp;{s.issueNumber} · {s.title}
                  </span>
                  <span className="na-meta">
                    {s._count.articles} {s._count.articles === 1 ? 'piece' : 'pieces'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
