'use client'
import { useState } from 'react'

function plausible(event: string, props?: Record<string, string>) {
  ;(window as unknown as { plausible?: (e: string, o?: { props?: Record<string, string> }) => void })
    .plausible?.(event, props ? { props } : undefined)
}

type Source = 'HOMEPAGE' | 'ARTICLE_FOOT' | 'FOOTER' | 'ADMIN'

export function NewsletterForm({ source = 'HOMEPAGE' }: { source?: Source }) {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email || loading) return // guard against duplicate submits
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(
          res.status === 429
            ? 'Too many attempts. Please try again in a little while.'
            : (data.error ?? 'Something went wrong. Please try again.'),
        )
      } else {
        setSubmitted(true)
        plausible('Newsletter Signup', { source })
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div className="news-thanks" role="status" aria-live="polite">
        <span className="kicker kicker-accent">One more step</span>
        <h2>Check your inbox.</h2>
        <p>
          We&#8217;ve sent a confirmation link to <strong>{email}</strong>. You&#8217;re only
          subscribed once you click it &#8212; that way we know it&#8217;s really you.
        </p>
        <p className="news-fine">If it doesn&#8217;t arrive within five minutes, check spam.</p>
      </div>
    )
  }

  return (
    <form className="news-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="nl-email" className="news-label">Email address</label>
      <input
        id="nl-email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder="you@inbox.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="news-input"
        disabled={loading}
        aria-describedby="nl-consent"
        aria-invalid={error ? true : undefined}
      />
      {error && (
        <p className="news-error" role="alert">{error}</p>
      )}
      <button type="submit" className="news-submit" disabled={loading || !email}>
        {loading ? 'Subscribing…' : 'Subscribe to The Synthesis'}
      </button>
      <p id="nl-consent" className="news-fine">
        Double opt-in: we&#8217;ll email a confirmation link, and you&#8217;re subscribed only once
        you click it. One letter a week — no spam, unsubscribe in one click, and we never share or
        sell your email. See our <a href="/privacy">privacy policy</a>.
      </p>
    </form>
  )
}
