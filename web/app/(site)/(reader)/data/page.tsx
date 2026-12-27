import type { Metadata } from 'next'
import Link from 'next/link'
import { listDatasets } from '@/lib/data-library'
import { SITE_NAME } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Economic data',
  description: `Verified, citable Nigerian economic data — inflation, exchange rates, debt and more — with full source attribution from ${SITE_NAME}.`,
  alternates: { canonical: '/data' },
  openGraph: {
    title: `Economic data | ${SITE_NAME}`,
    description: 'Verified, citable Nigerian economic data with full source attribution.',
    url: '/data',
    type: 'website',
    siteName: SITE_NAME,
  },
}

// Roadmap — intended datasets with their real primary sources. These are
// NOT yet published: no data is shown until a verified source is ingested.
const PLANNED: { name: string; source: string }[] = [
  { name: 'Exchange Rates', source: 'CBN / FMDQ' },
  { name: 'Public Debt', source: 'Debt Management Office' },
  { name: 'GDP', source: 'NBS / World Bank' },
  { name: 'Government Revenue', source: 'OAGF / Ministry of Finance' },
  { name: 'Interest Rates', source: 'CBN' },
  { name: 'Trade', source: 'NBS / Customs' },
  { name: 'Employment', source: 'NBS Labour Force Survey' },
  { name: 'Energy Costs', source: 'NMDPRA / NBS' },
]

export default function DataIndexPage() {
  const datasets = listDatasets()
  const liveCategories = new Set(datasets.map((d) => d.category))
  const planned = PLANNED.filter((p) => !liveCategories.has(p.name))

  return (
    <div className="page page-topic">
      <header className="topic-head">
        <span className="kicker kicker-accent">Data library</span>
        <h1 className="topic-title">Economic data</h1>
        <p className="topic-intro">
          Verified Nigerian economic series, each with its original source, units, methodology
          and licence — built to be understood, explored and cited. We never fabricate, interpolate
          or splice incompatible series.
        </p>
      </header>

      <section aria-labelledby="ds-live-h">
        <div className="home-section-head"><h2 id="ds-live-h" className="home-section-title">Available now</h2></div>
        <ul className="ds-index-grid">
          {datasets.map((d) => (
            <li key={d.slug}>
              <Link href={`/data/${d.slug}`} className="ds-index-card">
                <span className="ds-index-cat">
                  {d.category}
                  {d.kind === 'reference' && <span className="ds-index-tag">Link-only</span>}
                </span>
                <span className="ds-index-title">{d.shortTitle ?? d.title}</span>
                <span className="ds-index-meta">{d.frequency} · {d.source.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {planned.length > 0 && (
        <section aria-labelledby="ds-planned-h" className="ds-section">
          <div className="home-section-head"><h2 id="ds-planned-h" className="home-section-title">In the pipeline</h2></div>
          <p className="home-section-lede">
            Coming as each source is verified and ingested. No figures are shown until then.
          </p>
          <ul className="ds-planned-list">
            {planned.map((p) => (
              <li key={p.name}>
                <span className="ds-planned-name">{p.name}</span>
                <span className="ds-planned-src">{p.source}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
