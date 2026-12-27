import Link from 'next/link'

export const metadata = {
  title: 'Unsubscribed',
  robots: { index: false, follow: true },
}

export default async function UnsubscribedPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status } = await searchParams
  const invalid = status === 'invalid'

  return (
    <div className="page news-result">
      {invalid ? (
        <>
          <span className="kicker kicker-accent">Invalid link</span>
          <h1 className="news-result-title">Invalid unsubscribe link</h1>
          <p className="news-result-body">
            This link is invalid or has already been used. To unsubscribe, please use the link in
            the most recent newsletter email.
          </p>
        </>
      ) : (
        <>
          <span className="kicker">Unsubscribed</span>
          <h1 className="news-result-title">You&#8217;ve been unsubscribed</h1>
          <p className="news-result-body">
            You&#8217;ll no longer receive newsletter emails from The Nigerian Economists. No hard
            feelings — you can resubscribe any time.
          </p>
          <Link href="/newsletter" className="news-result-cta">Resubscribe</Link>
        </>
      )}
      <div style={{ marginTop: '32px' }}>
        <Link href="/" className="news-result-back">&#8592; Return to The Nigerian Economists</Link>
      </div>
    </div>
  )
}
