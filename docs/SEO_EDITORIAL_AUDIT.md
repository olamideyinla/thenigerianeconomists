# The Nigerian Economists — SEO & Editorial Audit

**Target:** https://www.thenigerianeconomists.com
**Audit date:** 27 December 2026
**Auditor role:** Technical SEO / digital-publishing architecture / editorial UX
**Scope:** Static code inspection of the repository (`web/`). No production code, articles, schemas, or accounts were modified. Production database was **not** accessed — DB-dependent claims are flagged as *verify in prod* with safe, read-only diagnostic queries provided.

---

## 1. Architecture summary

| Area | Finding |
|---|---|
| Framework | Next.js **16.2.6**, App Router, React 19.2, React Compiler enabled |
| Rendering | **Every public route is `export const dynamic = 'force-dynamic'`** — fully server-rendered on every request, no caching/ISR |
| Data | PostgreSQL via Prisma 7; `@prisma/adapter-pg` |
| Auth | Auth.js / next-auth v5 (database sessions); edge middleware guards `/admin` + `/account` by cookie presence |
| Search | MeiliSearch (self-hosted), degrades gracefully when unconfigured |
| Media | Cloudflare R2 + `next/image` (AVIF/WebP) |
| Email | Resend; double-opt-in newsletter; suppression list; webhooks |
| Hosting | Vercel (`vercel.json`, monorepo root + `web/`) |
| Deploy | GitHub Actions `ci.yml` + `deploy.yml` |

**Routing structure (public):**
`/` · `/articles/[slug]` · `/topics/[slug]` · `/authors/[slug]` · `/synthesis` + `/synthesis/[slug]` · `/rebuttals` · `/newsletter` (+ `/confirmed`, `/unsubscribed`) · `/search` · `/about` · `/transparency` · `/corrections` · `/contribute` · legal (`/privacy`, `/terms`, `/cookies`, `/dmca`) · `/feed.xml` · `/sitemap.xml` · `/robots.txt`.

The data model is genuinely strong for an editorial product: versioned COI disclosures, references with citation-integrity validation, corrections with severity, rebuttal graph, funders/transparency, audit log, double-opt-in newsletter. The **editorial foundations are excellent**; the gaps are concentrated in (a) the publish/date workflow, (b) SEO plumbing (canonicals, site URL, structured data, Google News), and (c) caching/performance.

---

## 2. PRIORITY INVESTIGATION — "articles dated later than 15 May 2026"

### What the code actually does

1. **Seed data ends at 2026-05-12.** Every seeded article (`prisma/seed.ts`) has an explicit UTC `publishedAt` between `2026-04-20` and `2026-05-12`. **No seeded article is dated after 15 May 2026.** So any later dates on the live homepage come from *real editorial activity after launch*, not from the seed.

2. **`publishArticle()` always stamps the current moment.**
   `app/admin/(protected)/articles/[id]/actions.ts:128`
   ```ts
   const publishedAt = new Date()
   await db.article.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt } })
   ```
   There is **no field in the admin UI to set or back-date `publishedAt`** — `MetadataPanel.tsx` exposes only `scheduledFor`, never `publishedAt`. Consequence: whenever an editor clicks **Publish** (including publishing an older draft, or re-publishing after a fix), the article is stamped with the *click-time* date. An article authored in April but published in, say, July 2026 will read "July 2026."

3. **No public query gates on `publishedAt <= now()`.** Homepage, article page, topic, author, sitemap and feed filter **only** on `status = 'PUBLISHED'` (see §3, P0-1). Nothing prevents an article whose `publishedAt` is in the future from appearing immediately.

4. **"Scheduled publishing" is non-functional.** The `SCHEDULED` enum value and the `scheduledFor` column exist and can be saved, but **no cron/job anywhere promotes `SCHEDULED → PUBLISHED`** (confirmed: no crons in `vercel.json`, no scheduled route, no job runner). `publishArticle` ignores `scheduledFor` entirely. So "scheduling" does nothing on its own; editors must manually click Publish, which then stamps `new Date()`.

5. **Timezone drift is possible.** `scheduledFor` is captured by a `<input type="datetime-local">` (a timezone-less wall-clock string) and parsed with `new Date(fields.scheduledFor)` — interpreted in the **server's** zone (UTC on Vercel), not Africa/Lagos (UTC+1). Display uses `toLocaleDateString('en-GB', …)` / date-fns `format(new Date(d), …)`, also rendered in the server zone. An article intended for a Lagos date near midnight can render ±1 day off.

### Most probable explanation (ranked)

| Likelihood | Cause | Why |
|---|---|---|
| **Most likely** | **Workflow stamping** — late/re-publishing stamps `new Date()` with no way to set the true date | Deterministic in code; explains "dates later than expected" for genuinely older pieces |
| Possible | **Future-dated rows reaching the public site** because no `publishedAt <= now()` gate exists | Real code defect; would require a future `publishedAt` to have been written (manual DB edit, import, or TZ rollover) |
| Possible | **Timezone rollover** making a date read one day late | Only affects pieces published near midnight Lagos time |
| Unlikely | Seed/metadata | Seed maxes at 2026-05-12; no code writes future dates automatically |

### Verdict

The displayed dates are **not being corrupted at random** — they are the real wall-clock instant at which **Publish** was clicked. The reason the homepage shows dates after 15 May 2026 is almost certainly a combination of (a) **ongoing publishing since launch** (expected) and/or (b) **older drafts published late and stamped with the click date** because the workflow offers **no field to set the genuine publication date** and **no working scheduler**. The absence of a `publishedAt <= now()` gate means that if any future date *does* exist in the data it will leak immediately.

**Per your instruction, no dates were changed.** Run this **read-only** query in production to classify the actual rows before deciding anything:

```sql
-- Any PUBLISHED article dated in the future (true leak via missing gate):
SELECT slug, headline, status, "publishedAt", "scheduledFor", "createdAt", "updatedAt"
FROM "Article"
WHERE status = 'PUBLISHED' AND "publishedAt" > now()
ORDER BY "publishedAt" DESC;

-- PUBLISHED articles whose publishedAt is much later than createdAt
-- (symptom of late publishing / click-time stamping):
SELECT slug, headline, "createdAt", "publishedAt",
       "publishedAt" - "createdAt" AS lag
FROM "Article"
WHERE status = 'PUBLISHED'
ORDER BY lag DESC
LIMIT 50;

-- Stranded SCHEDULED articles the (nonexistent) scheduler never published:
SELECT slug, headline, status, "scheduledFor"
FROM "Article"
WHERE status = 'SCHEDULED'
ORDER BY "scheduledFor";
```

Fixes for the underlying defects are in §3 (P0-1, P0-3) and §4 (P1-5).

---

## 3. FINDINGS

Each finding: **Evidence · Affected URLs · Affected files · SEO impact · Editorial impact · Recommended solution · Complexity.**

---

### P0 — Critical

---

#### P0-1 · No `publishedAt <= now()` gate on any public query

**Evidence:** Every reader-facing query filters on `status: 'PUBLISHED'` only, never on the publish time.
- `app/(site)/page.tsx:63` — homepage: `where: { status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }`
- `app/(site)/(reader)/articles/[slug]/page.tsx:81` — `findUnique({ where: { slug, status: 'PUBLISHED' } })`
- `app/sitemap.ts:10`, `app/feed.xml/route.ts:20`, `app/opengraph-image.tsx:12`, topic `:31`, author `:33`.

**Affected URLs:** `/`, `/articles/*`, `/topics/*`, `/authors/*`, `/sitemap.xml`, `/feed.xml`.
**Affected files:** the six files above.
**SEO impact:** Future-dated articles can be indexed with a date Google reads as "in the future" (suppresses/devalues in News & Top Stories); premature URLs can be crawled, then change — crawl waste and freshness confusion.
**Editorial impact:** Embargoed/not-yet-public pieces can leak the instant `publishedAt` is in the future; this is the mechanical enabler of the "dates later than expected" symptom.
**Recommended solution:** Add a shared clause to every public read, e.g. `where: { status: 'PUBLISHED', publishedAt: { lte: new Date() } }`. Centralise it (a `publishedArticleWhere()` helper) so no query is missed. Return `notFound()` for `/articles/[slug]` when `publishedAt` is in the future.
**Complexity:** Low (one clause per query; ~6 files).

---

#### P0-2 · `NEXT_PUBLIC_SITE_URL` must be confirmed in production; fallbacks are inconsistent

**Evidence:** The committed `.env.production.local` snapshot shows `NEXT_PUBLIC_SITE_URL=""` (empty). This value is the canonical base for metadata, sitemap, feed, robots and JSON-LD. Fallbacks disagree:
- `app/layout.tsx:73` → `?? 'http://localhost:3000'` (used by `metadataBase`)
- `app/sitemap.ts:6`, `app/feed.xml/route.ts:5` → `?? 'http://localhost:3000'`
- `app/robots.ts:3` → `?? 'https://thenigerianeconomists.com'` (**non-www**, while the site is served at **www**)

Note `'' ?? x` evaluates to `''` (empty string is not nullish), so an empty value would **not** hit the fallback — `new URL('')` in `metadataBase` would throw at build. Since the site is live, the real value is presumably set in the Vercel dashboard; the snapshot is stale.

**Affected URLs:** All — canonical/OG/sitemap/feed/JSON-LD absolute URLs.
**Affected files:** `app/layout.tsx`, `app/sitemap.ts`, `app/feed.xml/route.ts`, `app/robots.ts`, `app/(site)/(reader)/articles/[slug]/page.tsx` (JSON-LD).
**SEO impact:** If the base ever resolves to `localhost` or empty, every absolute URL (OG, sitemap, feed, JSON-LD, robots `host`/`sitemap`) is wrong → Google/Bing drop OG cards, can't fetch sitemap, JSON-LD URLs invalid. The www/non-www disagreement invites duplicate-host indexing.
**Editorial impact:** Broken social share cards undermine credibility.
**Recommended solution:** (1) Confirm `NEXT_PUBLIC_SITE_URL` in Vercel = exactly `https://www.thenigerianeconomists.com` (one canonical host). (2) Unify the fallback to that same value in all four files. (3) Add a Vercel redirect enforcing a single host (www ↔ apex) at the edge. (4) Add a build-time assertion that the var is a valid absolute URL.
**Complexity:** Low.

---

#### P0-3 · No canonical URLs anywhere

**Evidence:** `alternates.canonical` is **absent in every `generateMetadata`** and in root metadata (grep for `canonical`/`alternates` returns only the RSS `<atom:link>`). Article, topic and author pages set title/description/OG but no canonical.

**Affected URLs:** All indexable pages.
**Affected files:** `app/layout.tsx`, `app/(site)/(reader)/articles/[slug]/page.tsx:34`, `topics/[slug]/page.tsx:13`, `authors/[slug]/page.tsx:13`.
**SEO impact:** With `force-dynamic` and no canonical, query-string, trailing-slash, and www/apex variants are all independently indexable → duplicate content, split signals, diluted ranking. A primary Google/Bing hygiene failure.
**Editorial impact:** None directly.
**Recommended solution:** Add `alternates: { canonical: '/articles/<slug>' }` (relative; `metadataBase` resolves it) to each page's metadata, and a self-canonical on the homepage/section pages. Standardise trailing-slash behaviour.
**Complexity:** Low.

---

#### P0-4 · Scheduled publishing is non-functional (no scheduler)

**Evidence:** No cron in `vercel.json`, no scheduled route, no job runner. `scheduledFor` is written by `saveArticleDraft` (`actions.ts:44`) and surfaced in `MetadataPanel.tsx:143`, but `publishArticle` ignores it and nothing promotes `SCHEDULED → PUBLISHED`. The admin dashboard even counts `SCHEDULED` articles (`app/admin/(protected)/page.tsx:22`) that will never auto-publish.

**Affected URLs:** `/admin/*` workflow; downstream `/`, `/articles/*`.
**Affected files:** `actions.ts` (`publishArticle`), missing cron config.
**SEO impact:** Indirect — encourages manual late-publishing that mis-stamps dates (P1-5), and freshness cadence becomes erratic.
**Editorial impact:** Editors believe they've scheduled a piece; it silently never goes live (or they must babysit a manual Publish click). Direct contributor to the date symptom.
**Recommended solution:** Add a Vercel Cron (e.g. every 5 min) hitting a protected route that runs `UPDATE Article SET status='PUBLISHED', publishedAt = "scheduledFor" WHERE status='SCHEDULED' AND "scheduledFor" <= now()`, then reindexes search and revalidates `/`. Make `publishArticle` respect an explicit scheduled time. (Pairs with P0-1's gate.)
**Complexity:** Medium.

---

### P1 — High

---

#### P1-5 · Publish workflow cannot set/correct the true publication date

**Evidence:** `publishArticle` hard-codes `publishedAt = new Date()` (`actions.ts:128`). `MetadataPanel.tsx` has no `publishedAt` input. `dateModified` in JSON-LD is `updatedAt` (`articles/[slug]/page.tsx:275`), which changes on *every* edit.
**Affected URLs:** `/articles/*`, `/`, `/topics/*`, `/authors/*`.
**Affected files:** `actions.ts`, `MetadataPanel.tsx`, `articles/[slug]/page.tsx`.
**SEO impact:** Trailing `dateModified` churn on trivial edits makes Google think pieces are constantly updated (can look manipulative; dampens News trust). No ability to back-date imported/archival content correctly.
**Editorial impact:** **This is the root editorial cause of the date symptom** — the system equates "published" with "clicked Publish just now." No backdating, no correction of a wrong date without direct DB access.
**Recommended solution:** Add an editable `publishedAt` (date+time, Africa/Lagos) in `MetadataPanel`, defaulting to now on first publish but editable thereafter by editors (audit-logged). Only bump `dateModified` for *substantive* edits (e.g. a manual "mark as updated" or correction issuance), not every autosave.
**Complexity:** Medium.

---

#### P1-6 · Not eligible/optimised for Google News

**Evidence:** No Google News sitemap (`<urlset xmlns:news>` with `news:publication`, `news:publication_date`, 48-hour window). Standard `sitemap.ts` only. `NewsArticle` JSON-LD exists but lacks an `image` (`articles/[slug]/page.tsx:250`). A full-screen splash (P1-10) and missing canonicals (P0-3) further hurt. Publisher is correctly `NewsMediaOrganization`.
**Affected URLs:** All article URLs; `/news-sitemap.xml` (to be created).
**Affected files:** new `app/news-sitemap.xml/route.ts`; `articles/[slug]/page.tsx` (JSON-LD `image`); `robots.ts` (list the news sitemap).
**SEO impact:** Missing the dedicated discovery channel for a news/analysis publisher; weak Top-Stories eligibility.
**Editorial impact:** Rigorous, timely economic commentary is exactly News-surface content — currently under-exposed.
**Recommended solution:** Add a News sitemap limited to the last 2 days of PUBLISHED articles; add `image` (the article OG/first figure) and keep `datePublished`/author/publisher in JSON-LD; apply via Google Publisher Center. Ensure P0-1/P0-3 first.
**Complexity:** Medium.

---

#### P1-7 · RSS feed is not auto-discoverable; thin item payload

**Evidence:** `/feed.xml` exists and is valid RSS 2.0, but there is **no `<link rel="alternate" type="application/rss+xml">` in `<head>`** (grep confirms only a footer anchor in `(site)/layout.tsx:57`). Items carry title/link/description/author/category/pubDate only — no full content, no `dc:creator`/`content:encoded`, no channel `<image>`.
**Affected URLs:** `/feed.xml`, all pages (head discovery).
**Affected files:** `app/layout.tsx` (add `alternates.types`), `app/feed.xml/route.ts`.
**SEO impact:** Feed readers, Bing, and AI crawlers auto-discover feeds via `<head>`; absence reduces syndication and AI ingestion.
**Editorial impact:** Lower reach/subscriber funnel via readers and aggregators.
**Recommended solution:** Add `alternates: { types: { 'application/rss+xml': '/feed.xml' } }` to root metadata; enrich items with `content:encoded` (rendered MDX) and `dc:creator`; add channel image.
**Complexity:** Low.

---

#### P1-8 · Broken internal navigation link `/funders` (404)

**Evidence:** `components/reader/SideMenu.tsx:76` links to `/funders`, but no such route exists — the public page is `/transparency` (`app/(site)/(reader)/transparency/`). The footer correctly uses `/transparency` (`(site)/layout.tsx:40`).
**Affected URLs:** `/funders` (404) linked from every page's side menu.
**Affected files:** `SideMenu.tsx:76`.
**SEO impact:** Sitewide link to a 404 → crawl waste, soft signal of neglect.
**Editorial impact:** Transparency ("Funders") is a trust surface — a dead link there is especially damaging to credibility.
**Recommended solution:** Point the link to `/transparency` (or add a `/funders` route/redirect).
**Complexity:** Trivial.

---

#### P1-9 · Structured-data gaps (sitewide + per-type)

**Evidence:** Only one JSON-LD block exists in the entire codebase (article page). Missing: sitewide `Organization`/`WebSite` (with `sameAs`, `SearchAction` for sitelinks search box), `BreadcrumbList`, author `Person`/`ProfilePage` (`sameAs` from `twitter`/`linkedin`), topic `CollectionPage`/`ItemList`, article `image`. Article JSON-LD interpolates `NEXT_PUBLIC_SITE_URL ?? ''` so URLs go empty if the env is missing (ties to P0-2).
**Affected URLs:** All.
**Affected files:** `app/layout.tsx` or `(site)/layout.tsx` (Org/WebSite), `articles/[slug]/page.tsx`, `topics/[slug]/page.tsx`, `authors/[slug]/page.tsx`.
**SEO impact:** Weaker rich-result eligibility, no sitelinks search box, weaker entity/author authority signals (important for E-E-A-T and AI answer attribution).
**Editorial impact:** Author expertise and org identity under-expressed to machines.
**Recommended solution:** Add a sitewide `Organization` + `WebSite`+`SearchAction` block; `BreadcrumbList` on article/topic; `Person` with `sameAs` on author pages; `image` on `NewsArticle`.
**Complexity:** Medium.

---

#### P1-10 · Full-screen splash overlay on every load

**Evidence:** `components/reader/SplashOverlay.tsx` renders a full-cover overlay (`useState(true)`) for 900 ms on **every** page, including in the server-rendered HTML (initial state is visible).
**Affected URLs:** All.
**Affected files:** `SplashOverlay.tsx`, `SiteHeader.tsx`.
**SEO impact:** Delays/obscures LCP and risks CLS and interaction readiness on mobile — all Core Web Vitals factors; counter-productive for News.
**Editorial impact:** Interstitial friction on each navigation; unusual for a serious publication and hostile to fast re-reading.
**Recommended solution:** Show once per session (sessionStorage) or remove for article routes; never cover the LCP element; ensure it's not in the SSR payload for crawlers.
**Complexity:** Low.

---

### P2 — Medium

---

#### P2-11 · Corrections/retractions not surfaced on the article

**Evidence:** The corrections page states "Factual and significant corrections are appended to the original article" (`corrections/page.tsx:36`), but the article query **does not include `corrections`** and never renders them or `retractionNote` (`articles/[slug]/page.tsx:81-109`). RETRACTED articles fail the `status:'PUBLISHED'` filter and **hard-404**.
**Affected URLs:** `/articles/*` (with corrections or retracted).
**Affected files:** `articles/[slug]/page.tsx`.
**SEO impact:** Retracted URLs 404 abruptly (lost link equity, no graceful signal). No visible correction history reduces trust/E-E-A-T.
**Editorial impact:** Stated corrections policy is **not implemented** on-article — a credibility and accountability gap.
**Recommended solution:** Include and render per-article correction notices (dated, severity-labelled) at the article head/foot; render RETRACTED articles as a tombstone (retraction notice + `noindex`) instead of a 404.
**Complexity:** Medium.

---

#### P2-12 · No pagination / archive; unbounded list queries

**Evidence:** Homepage `take: 10` (`page.tsx:66`) with no "older articles" path — the article page's "All articles" link points to `/` (`articles/[slug]/page.tsx:428`). Topic and author pages load the **entire** published set with no `take`/pagination (`topics/[slug]/page.tsx:30`, `authors/[slug]/page.tsx:32`).
**Affected URLs:** `/`, `/topics/*`, `/authors/*`.
**Affected files:** those three.
**SEO impact:** Articles beyond the homepage 10 have **no crawlable listing path** except topic/author → orphaning and shallow crawl. Unbounded queries degrade as the archive grows (TTFB/CWV).
**Editorial impact:** Older analysis becomes effectively undiscoverable on-site.
**Recommended solution:** Add a paginated archive (`/articles?page=n` or `/archive`) with `rel`-style pagination and real links; paginate topic/author with `take`/`skip`.
**Complexity:** Medium.

---

#### P2-13 · `force-dynamic` everywhere — no caching/ISR

**Evidence:** `export const dynamic = 'force-dynamic'` on `layout`, `page`, article, topic, author, synthesis, sitemap, feed. Every request hits Postgres and re-renders.
**Affected URLs:** All.
**Affected files:** all listed route files.
**SEO impact:** Slower TTFB/LCP (Core Web Vitals), higher crawl latency, higher infra cost. News content is highly cacheable.
**Editorial impact:** None directly.
**Recommended solution:** Use ISR / `revalidate` + tag-based revalidation (`revalidatePath` already called on publish). Reserve `force-dynamic` for truly per-user routes (`/account`, admin). Cache the feed/sitemap for minutes.
**Complexity:** Medium.

---

#### P2-14 · Timezone handling not pinned to Africa/Lagos

**Evidence:** `scheduledFor` parsed from a timezone-less `datetime-local` via `new Date(string)` (`actions.ts:45`) = server zone; display via `formatDate`/date-fns in server zone (`lib/format.ts:47`, `page.tsx:99`). Vercel runs UTC; Lagos is UTC+1.
**Affected URLs:** anywhere a date renders near a day boundary.
**Affected files:** `actions.ts`, `lib/format.ts`, all date renders.
**SEO impact:** `datePublished` can read ±1 day vs intent → minor freshness/News inaccuracy.
**Editorial impact:** Displayed publication dates can be off by a day for late-night publishing.
**Recommended solution:** Treat all editorial timestamps as Africa/Lagos: convert `datetime-local` input to Lagos→UTC explicitly on save, and format with `timeZone: 'Africa/Lagos'`.
**Complexity:** Low–Medium.

---

#### P2-15 · Per-type metadata/OG gaps

**Evidence:** Topic metadata has no OG/canonical (`topics/[slug]/page.tsx:17`); author description is `` `${role} at ${affiliation}` `` which reads oddly when fields are empty (`authors/[slug]/page.tsx:19`); no OG image for topic/author. Homepage relies on root OG only.
**Affected URLs:** `/topics/*`, `/authors/*`.
**Affected files:** those two.
**SEO impact:** Weaker SERP snippets and social cards for section/author hubs (key authority pages).
**Editorial impact:** Author/section pages present poorly when shared.
**Recommended solution:** Add canonical + OG (title/description/image) per topic and author; sanitise empty-field descriptions.
**Complexity:** Low.

---

#### P2-16 · Newsletter preference checkboxes are non-functional

**Evidence:** `NewsletterForm.tsx:62-68` checkboxes are uncontrolled (`defaultChecked`) and never read or sent; only `email` is POSTed. The subscribe schema stores a single `source`, no preferences.
**Affected URLs:** `/newsletter`, inline CTAs.
**Affected files:** `NewsletterForm.tsx`, `app/api/newsletter/subscribe/route.ts`, schema `NewsletterSubscription`.
**SEO impact:** None.
**Editorial impact:** Implied subscriber control (Synthesis / rebuttals / corrections / funders) is illusory — a consent/expectations mismatch that can raise complaint/unsubscribe rates (hurting deliverability).
**Recommended solution:** Either wire preferences to stored fields and honour them at send time, or remove the checkboxes until supported.
**Complexity:** Medium (to implement) / Trivial (to remove).

---

### P3 — Low

---

#### P3-17 · Stale hardcoded issue label in nav

**Evidence:** `SideMenu.tsx:81` hardcodes `Issue 18 · 12 May 2026`. Live `latestSynthesis` data exists but isn't used here.
**SEO/Editorial impact:** Nav permanently advertises an old issue → looks abandoned, undermines freshness/credibility.
**Recommended solution:** Drive from `latestSynthesis` (issue number + week) or remove.
**Complexity:** Trivial.

---

#### P3-18 · Accessibility & mobile polish

**Evidence:** Heavy inline styles across reader pages; `--ink-soft` on light backgrounds is a contrast risk (verify ≥4.5:1); primary section nav is hidden behind a JS hamburger with no persistent visible nav on desktop (links *are* in the DOM so crawlable, but discoverability/UX suffers); footer "Editorial Standards" duplicates `/about` (`(site)/layout.tsx:41`); search modal focus-trap not verified. No explicit `viewport`/`themeColor`/manifest (Next injects a default viewport, so mobile scaling is OK, but no theme-color/PWA affordances).
**SEO impact:** Accessibility overlaps with CWV/usability signals; weak contrast and modal-only nav hurt engagement.
**Editorial impact:** Reading experience on mobile is the core product; nav friction and contrast reduce retention.
**Recommended solution:** Audit contrast; add a persistent (at least desktop) section nav; fix the duplicate "Editorial Standards" target; verify focus management in the search/menu dialogs; add `themeColor` + web manifest.
**Complexity:** Medium.

---

#### P3-19 · Feed/sitemap minor hygiene

**Evidence:** Sitemap sets `changeFrequency`/`priority` (ignored by Google — harmless). Feed has no `<image>`/`managingEditor`; `lastBuildDate` derives from newest `publishedAt` rather than build time. `extractIntro` regex runs over full MDX for up to 10 homepage articles per request (cheap, but recurs under `force-dynamic`).
**SEO impact:** Negligible.
**Editorial impact:** Minor feed presentation.
**Recommended solution:** Optional polish; prioritise after caching (P2-13).
**Complexity:** Trivial.

---

## 4. What is already strong (keep)

- **Citation integrity:** `validateArticle` blocks publishing when `{{N}}` citations are out of range or references go uncited (`actions.ts:77`).
- **Versioned COI disclosures** rendered on author pages (current + former) and on articles.
- **Double opt-in newsletter** with confirm tokens, suppression list, Resend webhooks, one-click unsubscribe.
- **Transparency surfaces:** funders, corrections log, DMCA, editorial pages all exist.
- **Security headers:** strong CSP, HSTS preload, nosniff, Referrer-Policy, Permissions-Policy (`next.config.ts`).
- **Correct publisher typing** (`NewsMediaOrganization`) and article OG images generated dynamically.
- **Graceful search degradation** when MeiliSearch is unconfigured.
- **Nav links are server-rendered in the DOM** (drawer hidden by CSS), so topic/section links remain crawlable despite the hamburger UI.

---

## 5. Prioritised roadmap

### Phase 0 — Correctness & indexation hygiene (days, do first)
1. **P0-2** Confirm/unify `NEXT_PUBLIC_SITE_URL` = `https://www.thenigerianeconomists.com`; single canonical host + edge redirect; build-time URL assertion.
2. **P0-1** Add `publishedAt <= now()` gate to all public reads (centralised helper); future-dated `/articles/*` → 404.
3. **P0-3** Add canonical URLs to all indexable pages; standardise trailing slash.
4. **P1-8** Fix `/funders` → `/transparency`.
5. **P2-14 (save path)** Pin editorial timestamps to Africa/Lagos.
6. *Investigation:* run the §2 diagnostic queries; review flagged rows with editors **before** any date change (do **not** rewrite historical dates without verifying original records).

### Phase 1 — Discovery & workflow (1–2 weeks)
7. **P0-4** Vercel Cron scheduler for `SCHEDULED → PUBLISHED`.
8. **P1-5** Editable `publishedAt` in admin + disciplined `dateModified`.
9. **P1-6** Google News sitemap + `image` in `NewsArticle`; submit via Publisher Center.
10. **P1-7** RSS `<head>` auto-discovery + richer items.
11. **P1-9** Sitewide `Organization`/`WebSite`+`SearchAction`, `BreadcrumbList`, author `Person`, article `image`.
12. **P1-10** Make the splash once-per-session / drop on article routes.

### Phase 2 — Performance, depth, trust (2–4 weeks)
13. **P2-13** Replace `force-dynamic` with ISR + tag revalidation on article/topic/author/home/feed/sitemap.
14. **P2-12** Paginated archive; paginate topic/author queries.
15. **P2-11** Render corrections on-article; retraction tombstone + `noindex` (vs 404).
16. **P2-15** Per-topic/author canonical + OG.
17. **P2-16** Wire or remove newsletter preferences.

### Phase 3 — Polish (ongoing)
18. **P3-17** Dynamic issue label in nav.
19. **P3-18** Accessibility/contrast, persistent nav, dialog focus, `themeColor`/manifest.
20. **P3-19** Feed/sitemap minor hygiene.

### Objective → primary levers
| Objective | Levers |
|---|---|
| Google organic visibility | P0-1, P0-2, P0-3, P1-9, P2-12, P2-13 |
| Google News eligibility | P1-6, P0-1, P0-3, P1-10, P0-4 |
| Bing visibility | P0-2, P0-3, P1-7, P1-9 |
| AI search discoverability | P1-7, P1-9, P0-3 (clean canonical/feeds + structured entities) |
| Newsletter subscribers | P1-10, P2-16, P1-7 |
| Editorial credibility | P2-11, P1-5, P1-8, P3-17, transparency surfaces |
| Article discoverability | P2-12, P1-6, P1-9, P0-1 |
| Mobile reading experience | P1-10, P2-13, P3-18 |

---

*No production code, articles, schemas, or user accounts were modified in producing this audit. All date-related recommendations are gated behind verification of original records per instruction.*
