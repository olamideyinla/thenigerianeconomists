import Link from 'next/link'
import { db } from '@/lib/db'
import { SiteHeader } from '@/components/reader/SiteHeader'
import { organizationSchema, websiteSchema, jsonLd } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const topicsRaw = await db.topic.findMany({
    orderBy: { displayOrder: 'asc' },
    select: {
      slug: true,
      name: true,
      _count: { select: { articles: { where: { status: 'PUBLISHED' } } } },
    },
  })

  // Only surface topics that have published content in the nav drawer —
  // empty reserved stubs and the zero-assignment flagship stay out.
  const topics = topicsRaw
    .filter((t) => t._count.articles > 0)
    .map((t) => ({
      slug: t.slug,
      name: t.name,
      count: t._count.articles,
    }))

  return (
    <>
      {/* Sitewide structured data: Organization + WebSite (with SearchAction) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(organizationSchema()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(websiteSchema()) }}
      />
      <a href="#main-content" className="skip-link">Skip to content</a>
      <SiteHeader topics={topics} />
      <main id="main-content" tabIndex={-1}>{children}</main>
      <footer className="site-foot" aria-label="Site footer">
        <div className="sf-wordmark">
          <span className="sf-the">The</span>
          <span className="sf-ne">Nigerian Economists</span>
        </div>
        <p className="sf-tag">
          Rigorous economic analysis and commentary on Nigeria and Africa.
        </p>
        <div className="sf-cols">
          <nav aria-label="About">
            <span className="kicker">About</span>
            <ul>
              <li><Link href="/about">About the publication</Link></li>
              <li><Link href="/transparency">Funders &amp; Transparency</Link></li>
              <li><Link href="/about">Editorial Standards</Link></li>
              <li><Link href="/corrections">Corrections</Link></li>
            </ul>
          </nav>
          <nav aria-label="Read">
            <span className="kicker">Read</span>
            <ul>
              <li><Link href="/topics/nigerias-economy">Nigeria&#8217;s Economy</Link></li>
              <li><Link href="/">Latest articles</Link></li>
              <li><Link href="/data">Economic data</Link></li>
              <li><Link href="/synthesis">The Synthesis</Link></li>
              <li><Link href="/rebuttals">Rebuttal index</Link></li>
            </ul>
          </nav>
          <nav aria-label="Connect">
            <span className="kicker">Connect</span>
            <ul>
              <li><Link href="/newsletter">Newsletter</Link></li>
              <li><Link href="/feed.xml">RSS feed</Link></li>
            </ul>
          </nav>
        </div>
        <div className="sf-foot">
          <span>&#169; {new Date().getFullYear()} The Nigerian Economists.</span>
          <span aria-hidden="true">&#xB7;</span>
          <Link href="/privacy">Privacy</Link>
          <span aria-hidden="true">&#xB7;</span>
          <Link href="/terms">Terms</Link>
          <span aria-hidden="true">&#xB7;</span>
          <Link href="/cookies">Cookies</Link>
          <span aria-hidden="true">&#xB7;</span>
          <Link href="/dmca">DMCA</Link>
        </div>
      </footer>
    </>
  )
}
