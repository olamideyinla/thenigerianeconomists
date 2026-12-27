import Link from 'next/link'
import { ConfirmTracker } from './ConfirmTracker'

export const metadata = {
  title: 'Subscription confirmed',
  robots: { index: false, follow: true },
}

export default async function ConfirmedPage({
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
          <span className="kicker kicker-accent">Invalid or expired link</span>
          <h1 className="news-result-title">This confirmation link has expired</h1>
          <p className="news-result-body">
            Confirmation links expire after 7 days. Please subscribe again and we&#8217;ll send a fresh one.
          </p>
          <Link href="/newsletter" className="news-result-cta">Subscribe again</Link>
        </>
      ) : (
        <>
          <ConfirmTracker />
          <span className="kicker kicker-accent">You&#8217;re confirmed</span>
          <h1 className="news-result-title">Welcome to The Synthesis</h1>
          <p className="news-result-body">
            Your subscription to The Nigerian Economists is active. We&#8217;ll send you our next
            weekly synthesis as soon as it&#8217;s published. In the meantime, start reading.
          </p>
          <Link href="/" className="news-result-cta">Start reading &#8594;</Link>
        </>
      )}
    </div>
  )
}
