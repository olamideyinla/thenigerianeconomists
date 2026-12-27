# The Nigerian Economists — Analytics & Measurement

**Prepared:** 27 December 2026
**Role:** publishing analytics + SEO engineering
**Principle:** measure what helps editorial and growth decisions, with the **least** data and **no** tracking that requires consent banners. Never fabricate metrics; never expose subscriber data.

---

## 1 · Current analytics (audit)

| Tool | What | Privacy |
|---|---|---|
| **Plausible** | Pageviews + custom goals, loaded only when `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` is set (`app/layout.tsx`) | **Cookieless, no personal data, GDPR/NDPR-friendly — no consent banner required** |
| **First-party `viewCount`** | Per-article read counter (`ViewTracker` → `/api/articles/[slug]/view`) | Aggregate count only; no identifiers. Powers "Most read". |

Script upgraded to `script.outbound-links.tagged-events.js` so **outbound link clicks are tracked automatically** (see §Event catalogue).

## 2 · GA4 — evaluated, not adopted by default

Google Analytics 4 sets cookies and collects device/identifier data, which **requires a consent banner** under GDPR/NDPR and undercuts the current cookieless posture. **Recommendation: keep Plausible; do not add GA4** unless a specific need arises (e.g. ad attribution).

If GA4 is later required, it **must** be consent-gated: load `gtag` only after an explicit opt-in (a consent component writing a stored choice), default-deny, and keep Plausible for consent-free baseline metrics. Not implemented here by design.

## 3 · Google Search Console

- **Verify** ownership: set `NEXT_PUBLIC_GSC_VERIFICATION` (the token from GSC's "HTML tag" method) → emits `<meta name="google-site-verification">` (root metadata). Or verify via DNS TXT.
- **Submit sitemaps** (§5).

## 4 · Bing Webmaster Tools

- **Verify**: set `NEXT_PUBLIC_BING_VERIFICATION` → emits `<meta name="msvalidate.01">`. Or import the site from GSC (Bing supports it).
- **Submit sitemaps** (§5). Bing also receives instant updates via IndexNow (§6).

## 5 · Sitemap submission (documented)

Two sitemaps are generated and listed in `robots.txt`:
- `https://www.thenigerianeconomists.com/sitemap.xml` (all indexable pages + data hubs)
- `https://www.thenigerianeconomists.com/news-sitemap.xml` (articles from the last 48h)

Submit both in **GSC → Sitemaps** and **Bing → Sitemaps**. Re-submission isn't needed per-article — crawlers re-fetch; IndexNow (§6) pings Bing on publish.

## 6 · IndexNow (implemented, opt-in)

Instant indexing for Bing/Yandex/Seznam. **Opt-in**: set `INDEXNOW_KEY` (a random 8–128 hex string).
- The key is served at `/indexnow-key.txt` (`app/indexnow-key.txt/route.ts`); that location is declared in each ping.
- On publish, `publishArticle` calls `pingIndexNow([...article, home, topic URLs])` (`lib/indexnow.ts`). No-op when the key is unset; best-effort and never blocks publishing.
- Privacy-neutral: transmits only public URLs — no reader data.

## 7–12 · Event catalogue

Centralised, typed events in `lib/analytics.ts` (`track` / `trackOnce`). **Props are non-identifying only** (slug, topic, source, network) — never an email or name.

| Goal | Where | Props | Task |
|---|---|---|---|
| `Newsletter Signup` | subscribe forms (home/article/landing) | `source` | 7 |
| `Newsletter Confirmed` | double-opt-in confirmation page | — | 7 |
| `Article Read 50%` / `Article Completed` | `ReadingProgress` (ref-guarded, once each) | `slug` | 8 |
| `Article Endorsed` | `LikeBar` | `slug` | 8 |
| `Article Shared` | `LikeBar` (WhatsApp/Facebook/X/copy) | `slug`, `network` | 11 |
| **Outbound Link** (built-in) | **any external link** — references, data sources, author socials | destination URL | 10 |
| `Contribution Submitted` | `ContributeForm` on success | — | 12 |
| Topic navigation | Plausible **pageviews** on `/topics/*` (+ optional `Topic Opened`) | — | 9 |

## 13 · Avoiding duplicate events

- Milestone events (`Read 50%`, `Completed`) are guarded by refs so they fire **at most once** per load.
- Form events fire only on a successful response (the submit is disabled while in flight).
- `trackOnce(key, …)` dedupes any event per page load when needed.
- Outbound/pageview tracking is handled by Plausible once per interaction.

## 14 · Consent

Plausible is **cookieless and stores no personal data**, so under GDPR/NDPR **no consent banner is required** — this is the reason to prefer it. The cookie policy page should state that analytics are cookieless and privacy-preserving. Any future cookie-setting tool (e.g. GA4, ad pixels) **must** be gated behind explicit opt-in.

## 15 · Monthly reporting template

Pull from Plausible (+ GSC/Bing) on the 1st of each month. **Only real figures — never estimate or fill gaps.**

```
The Nigerian Economists — Measurement report, <month> <year>

AUDIENCE (Plausible)
- Unique visitors: ____        (MoM: __%)
- Total pageviews: ____        (MoM: __%)
- Views / visitor: ____
- Top 5 pages: ____

ACQUISITION
- Top sources: ____
- Search clicks (GSC): ____    impressions: ____    avg position: ____
- Bing clicks (Bing WMT): ____

ENGAGEMENT (goals)
- Article Read 50%: ____       Article Completed: ____
- Article Endorsed: ____       Article Shared: ____ (by network: ____)
- Outbound Link clicks: ____   (top destinations: ____)

GROWTH
- Newsletter Signup: ____      Confirmed: ____   (confirm rate: __%)
- Contribution Submitted: ____

INDEXING (GSC / Bing)
- Indexed pages: ____          Coverage issues: ____
- News sitemap status: ____    IndexNow submissions: ____

NOTES / ANOMALIES
- ____ (flag anything that looks wrong rather than papering over it)
```

---

*Environment variables introduced: `NEXT_PUBLIC_GSC_VERIFICATION`, `NEXT_PUBLIC_BING_VERIFICATION` (public meta tokens), `INDEXNOW_KEY` (server-only). All optional; each feature is a no-op until its variable is set. No subscriber data is sent to any analytics system.*
