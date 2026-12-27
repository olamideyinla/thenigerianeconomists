import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { db } from '@/lib/db'
import { getDataset } from '@/lib/data-library'
import { publicArticleListWhere, breadcrumbSchema, jsonLd, absoluteUrl, SITE_NAME } from '@/lib/seo'
import { DatasetChart } from '@/components/reader/DatasetChart'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ slug: string }>
}

const STATUS_LABEL: Record<string, string> = {
  OFFICIAL: 'Official',
  PROVISIONAL: 'Provisional',
  REVISED: 'Revised',
  ESTIMATE: 'Estimate',
  REPORTED: 'Reported',
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const d = getDataset(slug)
  if (!d) return {}
  const canonical = `/data/${slug}`
  return {
    title: d.title,
    description: d.description.slice(0, 160),
    alternates: { canonical },
    openGraph: { title: d.title, description: d.description.slice(0, 200), url: canonical, type: 'website', siteName: SITE_NAME },
  }
}

function fmtValue(value: number | null, unit: string): string {
  if (value === null) return '—'
  return unit === '%' ? `${value}%` : `${value} ${unit}`
}

export default async function DatasetPage({ params }: PageProps) {
  const { slug } = await params
  const d = getDataset(slug)
  if (!d) notFound()

  const first = d.observations[0]?.period
  const last = d.observations[d.observations.length - 1]?.period

  // Related analysis — real published articles in the dataset's topics (gated).
  const related = d.relatedTopicSlugs.length
    ? await db.article.findMany({
        where: { ...publicArticleListWhere(), topic: { slug: { in: d.relatedTopicSlugs } } },
        orderBy: { publishedAt: 'desc' },
        take: 4,
        select: { slug: true, headline: true, author: { select: { name: true } }, topic: { select: { name: true } } },
      })
    : []

  const chartData = d.observations.map((o) => ({ period: o.period, value: o.value }))

  // Sibling datasets to cross-link (e.g. nominal ↔ real), resolved to live ones.
  const relatedDatasets = d.relatedDatasetSlugs
    .map((s) => getDataset(s))
    .filter((x): x is NonNullable<typeof x> => !!x)

  // schema.org Dataset
  const datasetLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: d.title,
    description: d.description,
    url: absoluteUrl(`/data/${d.slug}`),
    ...(d.source.licenseUrl ? { license: d.source.licenseUrl } : {}),
    isAccessibleForFree: true,
    creator: { '@type': 'Organization', name: d.source.organization, ...(d.source.url ? { url: d.source.url } : {}) },
    ...(d.source.url ? { isBasedOn: d.source.url } : {}),
    ...(first && last ? { temporalCoverage: `${first}/${last}` } : {}),
    measurementTechnique: d.methodology,
    variableMeasured: { '@type': 'PropertyValue', name: d.category, unitText: d.unitLabel },
    ...(d.downloadable
      ? {
          distribution: [
            { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: absoluteUrl(`/api/data/${d.slug}?format=csv`) },
            { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: absoluteUrl(`/api/data/${d.slug}?format=json`) },
          ],
        }
      : {}),
  }
  const breadcrumbLd = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Data', path: '/data' },
    { name: d.title, path: `/data/${d.slug}` },
  ])

  return (
    <div className="page page-topic">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(datasetLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd) }} />

      <header className="ds-head">
        <span className="kicker kicker-accent">Data · {d.category}</span>
        <h1 className="ds-title">{d.title}</h1>
        <p className="ds-desc">{d.description}</p>
        <dl className="ds-meta">
          <div><dt>Unit</dt><dd>{d.unitLabel}</dd></div>
          <div><dt>Frequency</dt><dd>{d.frequency}</dd></div>
          {first && last && <div><dt>Coverage</dt><dd>{first}&#8211;{last}</dd></div>}
          {d.source.sourceLastUpdated && (
            <div><dt>Source updated</dt><dd>{d.source.sourceLastUpdated}</dd></div>
          )}
          <div><dt>Access</dt><dd>{d.downloadable ? 'Open download' : 'Link to source'}</dd></div>
        </dl>
      </header>

      {/* Reference (link-only) source guide — no re-hosted figures */}
      {d.kind === 'reference' && (
        <section className="ds-section" aria-labelledby="ds-ref-h">
          <h2 id="ds-ref-h" className="home-section-title">What this source publishes</h2>
          {d.sourceSeries.length > 0 && (
            <ul className="ds-caveats">
              {d.sourceSeries.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          )}
          <p className="ds-dl-note" style={{ marginTop: '14px' }}>
            This source does not permit redistribution, so we do not re-host its figures.{' '}
            <a href={d.source.url} target="_blank" rel="noopener noreferrer">
              View the official release at {d.source.name} ↗
            </a>
          </p>
        </section>
      )}

      {/* Chart (series only) */}
      {d.kind === 'series' && (
        <section className="ds-section" aria-labelledby="ds-chart-h">
          <h2 id="ds-chart-h" className="home-section-title">Chart</h2>
          <DatasetChart
            data={chartData}
            unit={d.unit}
            ariaLabel={`${d.title}. ${d.unitLabel}. ${first} to ${last}. Source: ${d.source.name}. Missing values shown as gaps.`}
          />
        </section>
      )}

      {/* Data table — the accessible source of truth (series only) */}
      {d.kind === 'series' && (
      <section className="ds-section" aria-labelledby="ds-table-h">
        <h2 id="ds-table-h" className="home-section-title">Data</h2>
        <div className="ds-table-wrap">
          <table className="ds-table">
            <caption className="ds-table-caption">{d.title} — {d.unitLabel}</caption>
            <thead>
              <tr><th scope="col">Period</th><th scope="col">Value</th><th scope="col">Status</th><th scope="col">Note</th></tr>
            </thead>
            <tbody>
              {d.observations.map((o) => (
                <tr key={o.period}>
                  <th scope="row">{o.period}</th>
                  <td className="ds-num">{fmtValue(o.value, d.unit)}</td>
                  <td><span className={`ds-status ds-status-${o.status.toLowerCase()}`}>{STATUS_LABEL[o.status] ?? o.status}</span></td>
                  <td className="ds-note-cell">{o.note ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Downloads (only where licensing permits) */}
        <div className="ds-downloads">
          {d.downloadable ? (
            <>
              <span className="ds-dl-label">Download:</span>
              <a className="ds-dl" href={`/api/data/${d.slug}?format=csv`}>CSV</a>
              <a className="ds-dl" href={`/api/data/${d.slug}?format=json`}>JSON</a>
            </>
          ) : (
            <span className="ds-dl-note">
              This source does not permit redistribution.{' '}
              <a href={d.source.url} target="_blank" rel="noopener noreferrer">View at {d.source.name} ↗</a>
            </span>
          )}
        </div>
      </section>
      )}

      {/* Methodology & revisions */}
      <section className="ds-section" aria-labelledby="ds-method-h">
        <h2 id="ds-method-h" className="home-section-title">Methodology &amp; revisions</h2>
        <p className="ds-prose">{d.methodology}</p>
        {d.revisionPolicy && <p className="ds-prose">{d.revisionPolicy}</p>}
        {d.primarySourceNote && <p className="ds-prose ds-prose-muted">{d.primarySourceNote}</p>}
      </section>

      {/* Related series (e.g. nominal ↔ real) */}
      {relatedDatasets.length > 0 && (
        <section className="ds-section" aria-labelledby="ds-sibling-h">
          <h2 id="ds-sibling-h" className="home-section-title">Related series</h2>
          <ul className="ds-related">
            {relatedDatasets.map((r) => (
              <li key={r.slug}>
                <Link href={`/data/${r.slug}`} className="ds-related-link">
                  <span className="ds-related-kicker">{r.category} · {r.valueType}</span>
                  <span className="ds-related-head">{r.shortTitle ?? r.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Explanatory notes / caveats */}
      {d.caveats.length > 0 && (
        <section className="ds-section" aria-labelledby="ds-notes-h">
          <h2 id="ds-notes-h" className="home-section-title">Read this carefully</h2>
          <ul className="ds-caveats">
            {d.caveats.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </section>
      )}

      {/* Source attribution */}
      <section className="ds-section ds-attribution" aria-labelledby="ds-src-h">
        <h2 id="ds-src-h" className="home-section-title">Source &amp; licence</h2>
        <p className="ds-prose">
          <a href={d.source.url} target="_blank" rel="noopener noreferrer">{d.source.name}</a>
          {d.source.indicator ? ` · ${d.source.indicator}` : ''} · Retrieved {d.source.retrievedAt}.
        </p>
        <p className="ds-cite">{d.source.attribution}</p>
        <p className="ds-prose ds-prose-muted">
          Licence: {d.source.licenseUrl
            ? <a href={d.source.licenseUrl} target="_blank" rel="noopener noreferrer">{d.source.license}</a>
            : d.source.license}
        </p>
      </section>

      {/* Related analysis */}
      {related.length > 0 && (
        <section className="ds-section" aria-labelledby="ds-rel-h">
          <h2 id="ds-rel-h" className="home-section-title">Related analysis</h2>
          <ul className="ds-related">
            {related.map((a) => (
              <li key={a.slug}>
                <Link href={`/articles/${a.slug}`} className="ds-related-link">
                  <span className="ds-related-kicker">{a.topic.name}</span>
                  <span className="ds-related-head">{a.headline}</span>
                  <span className="ds-related-author">{a.author.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
