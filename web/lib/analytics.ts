// ═══════════════════════════════════════════════════════════════════
// Analytics — a thin, typed wrapper over Plausible (cookieless, no PII).
//
// Why centralise: the raw `window.plausible(...)` call was duplicated across
// components with ad-hoc event names. One allowlist here prevents typos,
// keeps the event catalogue in sync with docs/ANALYTICS_MEASUREMENT.md, and
// gives us a single place to dedupe.
//
// PRIVACY: we send event names + non-identifying props only (slug, topic,
// source, destination host). Never an email, name or any subscriber data.
// Plausible sets no cookies and collects no personal data, so no consent
// banner is required.
// ═══════════════════════════════════════════════════════════════════

export type AnalyticsEvent =
  | 'Newsletter Signup'
  | 'Newsletter Confirmed'
  | 'Article Endorsed'
  | 'Article Read 50%'
  | 'Article Completed'
  | 'Article Shared'
  | 'Topic Opened'
  | 'Contribution Submitted'
// Note: outbound-link clicks (references, data sources, author socials) are
// captured automatically by Plausible's outbound-links extension as the
// built-in "Outbound Link" goal — no per-link code needed.

type Props = Record<string, string | number>

interface PlausibleWindow {
  plausible?: (event: string, opts?: { props?: Props }) => void
}

/** Fire an analytics event. No-op on the server or if Plausible isn't loaded. */
export function track(event: AnalyticsEvent, props?: Props): void {
  if (typeof window === 'undefined') return
  try {
    ;(window as unknown as PlausibleWindow).plausible?.(event, props ? { props } : undefined)
  } catch {
    /* analytics must never break the UI */
  }
}

// Per-page-load dedupe set so a given logical event fires at most once
// (e.g. "read 50%" or a repeated submit). Resets on full navigation.
const fired = new Set<string>()

/** Fire an event only once per page load for the given dedupe key. */
export function trackOnce(key: string, event: AnalyticsEvent, props?: Props): void {
  if (fired.has(key)) return
  fired.add(key)
  track(event, props)
}
