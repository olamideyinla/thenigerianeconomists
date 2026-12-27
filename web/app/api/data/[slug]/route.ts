import { type NextRequest } from 'next/server'
import { getDataset, toCSV, toJSON } from '@/lib/data-library'

export const dynamic = 'force-dynamic'

// Download a dataset as CSV or JSON — only where the source licence permits
// redistribution. Restrictive sources (e.g. NBS) are refused with a pointer
// to the official release instead.
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const d = getDataset(slug)
  if (!d) return new Response('Not found', { status: 404 })

  if (!d.downloadable) {
    return Response.json(
      {
        error: 'This dataset is not available for download under its source licence.',
        source: d.source.name,
        sourceUrl: d.source.url,
        license: d.source.license,
      },
      { status: 403 },
    )
  }

  const format = (req.nextUrl.searchParams.get('format') ?? 'csv').toLowerCase()

  if (format === 'json') {
    return new Response(toJSON(d), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${d.slug}.json"`,
        'X-Data-Attribution': d.source.attribution,
        'Cache-Control': 'public, max-age=3600',
      },
    })
  }

  if (format === 'csv') {
    return new Response(toCSV(d), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${d.slug}.csv"`,
        'X-Data-Attribution': d.source.attribution,
        'Cache-Control': 'public, max-age=3600',
      },
    })
  }

  return Response.json({ error: 'Unsupported format. Use ?format=csv or ?format=json.' }, { status: 400 })
}
