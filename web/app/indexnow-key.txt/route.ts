import { indexNowKey } from '@/lib/indexnow'

// Serves the IndexNow verification key at a fixed location declared in each
// ping. Returns 404 when IndexNow is not configured.
export const dynamic = 'force-dynamic'

export function GET() {
  const key = indexNowKey()
  if (!key) return new Response('Not found', { status: 404 })
  return new Response(key, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}
