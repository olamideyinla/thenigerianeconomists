import type { Metadata } from 'next'
import Script from 'next/script'
import { SITE_NAME, SITE_DESCRIPTION, SITE_LOCALE, siteUrl } from '@/lib/seo'
import {
  Fraunces,
  Newsreader,
  Public_Sans,
  Instrument_Serif,
  Source_Serif_4,
  Bricolage_Grotesque,
  Geist_Mono,
} from 'next/font/google'
import '@/styles/theme.css'
import '@/styles/styles-base.css'
import '@/styles/styles-article.css'
import '@/styles/styles-pages.css'
import '@/styles/styles-reader.css'
import '@/styles/styles-desktop.css'
import '@/styles/styles-media.css'
import '@/styles/styles-home.css'
import '@/styles/globals.css'

/* ── Fonts (self-hosted via next/font) ──────────────────────────── */

const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-fraunces',
  axes: ['SOFT', 'opsz'],
})

const newsreader = Newsreader({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-newsreader',
  style: ['normal', 'italic'],
})

const publicSans = Public_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-public-sans',
})

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  display: 'swap',
  preload: false, // decorative; not needed for first paint
  variable: '--font-instrument',
  weight: '400',
  style: ['normal', 'italic'],
})

const sourceSerif4 = Source_Serif_4({
  subsets: ['latin'],
  display: 'swap',
  preload: false, // secondary body face; loads on use
  variable: '--font-source-serif',
  style: ['normal', 'italic'],
  axes: ['opsz'],
})

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  display: 'swap',
  preload: false, // decorative display face
  variable: '--font-bricolage',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  display: 'swap',
  preload: false, // code/monospace only
  variable: '--font-geist-mono',
})

/* ── Metadata ───────────────────────────────────────────────────── */

const SITE_URL = siteUrl()

export const metadata: Metadata = {
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  alternates: {
    types: {
      'application/rss+xml': [{ url: '/feed.xml', title: `${SITE_NAME} — RSS` }],
    },
  },
  openGraph: {
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    type: 'website',
    locale: SITE_LOCALE,
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  // Search-engine ownership verification (opt-in via env; emits a <meta> tag
  // only when set). Google Search Console + Bing Webmaster Tools.
  verification: {
    ...(process.env.NEXT_PUBLIC_GSC_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION }
      : {}),
    ...(process.env.NEXT_PUBLIC_BING_VERIFICATION
      ? { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_VERIFICATION } }
      : {}),
  },
}

/* ── Root layout ────────────────────────────────────────────────── */

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fontVars = [
    fraunces.variable,
    newsreader.variable,
    publicSans.variable,
    instrumentSerif.variable,
    sourceSerif4.variable,
    bricolageGrotesque.variable,
    geistMono.variable,
  ].join(' ')

  return (
    <html lang="en" className={fontVars}>
      <body>
        {children}
        {process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN && (
          <Script
            defer
            data-domain={process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
            src="https://plausible.io/js/script.outbound-links.tagged-events.js"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  )
}
