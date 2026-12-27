# The Nigerian Economists — Reading Performance & Accessibility

**Prepared:** 27 December 2026
**Role:** frontend performance + editorial UX
**Targets:** LCP ≤ 2.5s · INP ≤ 200ms · CLS ≤ 0.1 (mobile, p75)

> **Measurement honesty.** Real Core Web Vitals require a browser and field/lab data; they can't be produced from this repo tooling. This document records the **structural** before/after (the levers that move each metric) and the **method** to capture the numbers. Fill the "measured" columns from Lighthouse/PageSpeed + CrUX once deployed.

---

## 1 · How to capture the baseline (method)

- **Lab:** Chrome DevTools → Lighthouse (Mobile, "Slow 4G / 4× CPU") on `/`, a long `/articles/[slug]`, and `/data/[slug]`. Record LCP, CLS, Total Blocking Time (INP proxy), and the "First Load JS" from `next build`.
- **Field:** PageSpeed Insights (CrUX) for the three URL types; track LCP/INP/CLS p75 weekly.
- **Bundle:** `next build` route table → "First Load JS" per route (requires a green build; see note in repo on the local Turbopack prerender bug — run on Vercel/Linux).

Record results here:

| URL | LCP (before→after) | INP | CLS | First-Load JS |
|---|---|---|---|---|
| `/` (home) | _/_ | _/_ | _/_ | _/_ |
| `/articles/[slug]` | _/_ | _/_ | _/_ | _/_ |
| `/data/[slug]` | _/_ | _/_ | _/_ | _/_ |

---

## 2 · Changes in this pass (structural before → after)

| # | Area | Before | After | Metric moved |
|---|---|---|---|---|
| 1 | **Load splash** | Full-screen overlay (`position:absolute; inset:0; z-index:100`) occluded the LCP element for **~900ms** on every initial load, and was a hydrated client component | **Retired** — content paints immediately; one fewer client component to hydrate | **LCP↓, CLS↓, INP↓, JS↓** |
| 2 | **Fonts** | **7** Google families all preloaded (`<link rel=preload>` for each) → large render-critical font payload | **3** preloaded (Fraunces, Newsreader, Public Sans); Instrument/Source Serif/Bricolage/Geist Mono set `preload:false` (still load on use, `display:swap`) | **LCP↓, bandwidth↓** (esp. slow mobile) |
| 3 | **Keyboard nav** | No skip link; `<main>` not focus-targetable | "Skip to content" link + `<main id>` focus target; consistent `:focus-visible` ring | **a11y / INP-perceived** |
| 4 | **Data tables** | Scroll wrapper only; `<th>` had no `scope`; region not keyboard-scrollable | `<th scope="col">`, wrapper is `role="region"` + `aria-label` + `tabindex=0` | **a11y (SR + keyboard)** |
| 5 | **References** | `#ref-N` anchors present but not focusable | `tabindex={-1}` so "jump to references" moves SR focus; `scroll-margin-top` for the sticky header | **a11y (footnote nav)** |

Everything else audited below was already in good shape (noted for completeness).

---

## 3 · Task coverage

1. **Baseline** — method + template above (§1).
2. **Typography** — body measure already widened for readability (prior work); font *loading* optimised (§2.2). Faces unchanged (brand preserved).
3. **Mobile article layouts** — already mobile-first with the 760/1024px broadsheet breakpoints; untouched.
4. **Images** — `next/image` with AVIF/WebP + R2 `remotePatterns` already configured; figures lazy-load below the fold. (Recommendation: set `priority` on a hero image where one exists.)
5. **Chart responsiveness** — `DatasetChart`/`NativeChart` use Recharts `ResponsiveContainer`; data tables now keyboard-scrollable (§2.4).
6. **Reduce JS** — splash client component removed (§2.1); React Compiler already enabled. (Further: audit `ReadingProgress` scroll handler, consider `next/dynamic` for below-the-fold interactive islands.)
7. **Caching** — feed/sitemap/data routes send `Cache-Control`. Reader pages are `force-dynamic` for the published-gate + per-user article state. **Recommendation (not done here — needs care):** move anonymous reader pages to ISR with tag-revalidation on publish (`revalidateTag`), keeping the article page dynamic only where it reads the session.
8. **Fonts** — §2.2.
9. **Article navigation** — skip link (§2.3); existing in-article citation rail + "jump to references".
10. **Accessible tables** — §2.4.
11. **Footnote navigation** — §2.5.
12. **Screen-reader** — landmarks (`<main>`, `<nav aria-label>`, `<section aria-labelledby>` from prior work), skip link, table regions, focusable refs. (Recommendation: manual NVDA/VoiceOver pass on one long article.)
13. **Keyboard navigation** — skip link + `:focus-visible` baseline (§2.3). (Recommendation: verify focus trap in the search/menu dialogs.)
14. **Slow mobile connections** — fewer preloaded fonts + no splash reduce first-load bytes and render-blocking (§2.1–2.2); test under Lighthouse "Slow 4G".
15. **Newsletter usability** — forms have labels, `aria-live` status/`role=alert`, consent copy, and a duplicate-submit guard (prior newsletter work).

---

## 4 · Preserved (verified untouched)

Article prose, mathematical notation, `{{N}}` citation references, and all economic data (data-library JSON, figures) are unchanged by this pass. The changes are font-loading hints, one removed decorative overlay, and accessibility attributes/CSS — no content, no numbers.

## 5 · Recommended next (higher-effort, deferred)

- **ISR for anonymous reader pages** with `revalidateTag('article', 'topic', 'data')` fired on publish — the single biggest remaining LCP/TTFB win, but it must keep per-user article state (session, endorsements, reader notes) out of the cached shell (e.g. render those via a client/streamed island).
- **`priority` + explicit `sizes`** on the article hero image.
- **Dynamic-import** the heaviest below-the-fold client islands (reader notes, rebuttal thread) to cut initial hydration.
