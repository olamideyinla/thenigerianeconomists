'use client'

import { useEffect } from 'react'

// Fires once when a subscriber lands on the confirmed page via a valid link,
// completing the signup → confirm funnel. Analytics only; no personal data.
export function ConfirmTracker() {
  useEffect(() => {
    ;(window as unknown as { plausible?: (e: string) => void }).plausible?.('Newsletter Confirmed')
  }, [])
  return null
}
