# The Nigerian Economists — Topic Architecture Report

**Prepared:** 27 December 2026
**Scope:** All topic hub pages (`/topics/[slug]`) and the taxonomy behind them.
**Status:** **Architecture proposal — no code or data changed yet.** Implementation is staged for approval, because the recommendations touch the topic taxonomy and require editorial sign-off on introductions and primary-data sources.

> Guardrails honoured throughout: no fabricated statistics, no filler/auto-generated articles, no changes to authors' arguments, and no changes to canonical **article** URLs (`/articles/[slug]` are independent of topic and will not move).

---

## 1 · Executive summary

The publication currently exposes **11 topic pages over 12 published articles (avg ≈ 1 per topic), none of which has an introduction.** Every topic page is therefore a bare, unintroduced list — the definition of a **thin hub** — and four topics are completely empty but still publicly linked and indexable.

The 12 **priority topics** requested cannot each become an authoritative hub today without manufacturing thin/doorway pages, which the brief explicitly forbids. The corpus does not support 12 deep hubs; it supports **~6 well-populated pillar hubs plus a set of cross-cutting theme tags and a few "emerging" or reserved (noindex) stubs.**

The right move is **consolidation, not proliferation**: merge thin/empty buckets into parent pillars, promote finer themes (Inflation, Exchange Rates, Taxation) to *tag filters within hubs* rather than separate pages, write real editorial introductions, surface foundational analysis by genuine signals (length, references, figures, responses), and link to **verified official data portals** (not invented statistics). Empty topics get a graceful noindex state, not a thin indexable page.

---

## 2 · Current-state audit

Published corpus (read-only query, 27 Dec 2026). "Anchor" = the substantive lead piece by real signals; "Responses" are short rebuttal/reply pieces.

| # | Topic (slug) | Published | Anchor piece (words · refs · figs · responses) | Shorter pieces | Intro? |
|---|---|---|---|---|---|
| 1 | FX & Monetary Policy (`fx`) | 3 | *The Phantom Liquidity in Nigeria's FX Window* — 3,120w · 12 refs · 2 figs · 2 responses | *Reading the NAFEM Tape Correctly* (1,200w), *A Note on Aggregated Turnover Disclosures* (800w) | ✗ |
| 2 | Fiscal Policy (`fiscal`) | **0** | — | — | ✗ |
| 3 | Subnational (`subnation`) | 1 | *Six States Are Insolvent… The FAAC Cushion* — 2,200w | — | ✗ |
| 4 | Subsidy & Energy (`subsidy`) | 2 | *Three Years After Removal, The Subsidy Is Back* — 2,400w · 1 response | *On Cost-Recovery Pricing* (600w) | ✗ |
| 5 | Banking & Finance (`banking`) | 2 | *The Tier-2 Banks Will Not All Make the Recapitalisation Deadline* — 2,640w · 1 response | *On Risk-Weighted Assets…* (900w) | ✗ |
| 6 | Labour & Inflation (`labour`) | 2 | *The Northern Inflation Divergence Is Not a Measurement Artefact* — 1,980w (kicker **Inflation**) | *The ₦70,000 Minimum Wage, in Real Terms…* (1,540w, kicker **Labour**) | ✗ |
| 7 | Welfare Economics (`welfare`) | **0** | — | — | ✗ |
| 8 | Health Economics (`health`) | 1 | *The Quiet Collapse of Primary-Health Capitation in Eight Northern States* — 1,980w | — | ✗ |
| 9 | Behavioural Economics (`behavioural`) | **0** | — | — | ✗ |
| 10 | Trade & AfCFTA (`trade`) | 1 | *AfCFTA's Quiet Failure at the Customs Counter* — 1,760w | — | ✗ |
| 11 | Political Economy (`political`) | **0** | — | — | ✗ |

**Observations**

- **0 / 11 topics have a description/introduction.** The `Topic.description` field exists in the schema but is unused → every hub renders as a thin list.
- **4 / 11 topics are empty** (`fiscal`, `welfare`, `behavioural`, `political`) yet appear in the drawer nav and topic sub-nav and are crawlable — thin/empty indexable pages.
- **Kickers already carry finer themes than the topic bucket.** Within `fx`, one anchor's kicker is *Monetary Policy*; within `labour`, kickers split into *Inflation* and *Labour*. This is the signal we use to build **theme tags** without inventing new thin topic rows.
- **Foundational pieces are identifiable by real signals**: *Phantom Liquidity* (3,120w, 12 references, 2 figures, 2 published responses, the only piece with recorded views) is unambiguously the flagship. The 2,000–2,600w anchors in subnational/subsidy/banking are the pillar pieces for their areas; the 600–1,200w "Response" pieces are secondary.

### Current page mechanics (`app/(site)/(reader)/topics/[slug]/page.tsx`)

| Capability | Today |
|---|---|
| Topic introduction | ✗ (renders `description` if set — but none are set) |
| Foundational highlighting | ✗ (flat chronological list) |
| Related-topic links | ✗ |
| Primary-data links | ✗ |
| Pagination | ✗ (loads **all** published articles; unbounded) |
| Empty-category handling | Shows "No published articles in this section yet" — **a thin, indexable page** |
| Metadata / canonical | ✓ (added in prior SEO work: title, description, OG, canonical, BreadcrumbList) |
| Sub-nav | Lists **all** topics incl. empty ones → links to thin pages |
| Canonical article URLs | ✓ preserved (articles are not nested under topics) |

---

## 3 · Overlap & gap analysis — priority topics × current taxonomy

| Priority topic | Where its content lives today | Verdict |
|---|---|---|
| **Nigeria's Economy** | Nowhere (cross-cutting) | **Gap** — no overview pillar |
| **Monetary Policy** | Folded inside `fx` (Phantom Liquidity kicker = *Monetary Policy*) | **Overlap** (merged with FX) |
| **Exchange Rates** | Folded inside `fx` (NAFEM/FX-window pieces) | **Overlap** (merged with Monetary Policy) |
| **Inflation** | Inside `labour` (Northern Inflation Divergence, kicker *Inflation*) | **Overlap** (merged with Labour) |
| **Fiscal Policy** | `fiscal` **empty**; real content in `subnation` (FAAC/state insolvency) | **Gap + misfiled** |
| **Public Finance** | Nowhere dedicated; overlaps subnational/FAAC | **Overlap/Gap** |
| **Taxation** | No topic, **no articles** | **Gap (no content)** |
| **Energy Economics** | `subsidy` (Subsidy & Energy) | **Match (renamed)** |
| **Labour Economics** | `labour` (Minimum Wage piece) | **Overlap** (merged with Inflation) |
| **Trade and AfCFTA** | `trade` | **Match** |
| **Development Economics** | No dedicated topic; `health`, `welfare`, capitation/subnational map here | **Gap + scattered** |
| **Political Economy** | `political` **empty** | **Gap (no content)** |

**Three structural problems**

1. **Compound buckets** merge distinct priority topics (`fx` = Monetary Policy + Exchange Rates; `labour` = Labour + Inflation; `subsidy` = Energy + subsidy).
2. **Empty/absent hubs**: `fiscal`, `welfare`, `behavioural`, `political` have no content; *Nigeria's Economy, Taxation, Public Finance, Development Economics* have no bucket at all.
3. **Scatter**: fiscal-adjacent content sits under `subnation`; development content is split across `health`/`welfare`/`subnation`.

---

## 4 · Proposed topic architecture

### 4.1 Principle: pillars + themes + reserved stubs (depth-gated)

A page is only an **indexable authoritative hub** when it clears a depth threshold; otherwise it is a **theme tag** inside a parent hub or a **reserved noindex stub**. This is what keeps us compliant with *"do not create thin topic pages."*

| Tier | Threshold | Treatment | Indexable? |
|---|---|---|---|
| **Pillar hub** | ≥ 3 substantive published pieces (or 1 flagship + ≥ 2 related) | Full hub: intro, foundational callout, curated + chronological lists, related topics, primary-data rail, pagination | ✅ |
| **Emerging hub** | 1–2 substantive pieces | Hub with full intro + related links + data rail so it is *not* thin, labelled "Developing coverage" | ✅ (only because intro + context give it substance) |
| **Theme tag** | Cross-cutting (lives in kickers) | Filter *within* a pillar (`?theme=inflation`), canonical to the pillar | ❌ (canonical → pillar) |
| **Reserved stub** | 0 pieces | Graceful "coverage coming" state linking to parent + related published work | ❌ `noindex` |

### 4.2 Priority-topic → hub map

| Priority topic | Recommended treatment | Source bucket(s) | Tier (today) |
|---|---|---|---|
| **Nigeria's Economy** | **New flagship pillar** — editorial overview that frames and links every area; strongest SEO anchor and the natural `/topics` landing concept | aggregates all | Pillar (as curation) |
| **Monetary Policy** | **Pillar** (rename/retarget `fx`); anchor *Phantom Liquidity* | `fx` | Pillar (3) |
| **Exchange Rates** | **Theme tag** inside Monetary Policy & FX (promote to its own pillar once ≥3 FX-specific pieces) | `fx` | Theme |
| **Inflation** | **Emerging hub** (promote out of `labour`); anchor *Northern Inflation Divergence* | `labour` | Emerging (1–2) |
| **Fiscal Policy** | **Pillar** = merge `fiscal` (empty) + `subnation`; anchor *Six States Insolvent* | `fiscal`+`subnation` | Emerging→Pillar |
| **Public Finance** | **Theme tag** inside Fiscal Policy (FAAC, debt, budgets) | `subnation` | Theme |
| **Taxation** | **Reserved stub** (noindex) until first piece | — | Stub (0) |
| **Energy Economics** | **Emerging hub** (rename `subsidy`); anchor *Subsidy Is Back* | `subsidy` | Emerging (2) |
| **Labour Economics** | **Emerging hub** (`labour` minus Inflation); anchor *Minimum Wage* | `labour` | Emerging (1–2) |
| **Trade and AfCFTA** | **Emerging hub** (`trade`); anchor *AfCFTA's Quiet Failure* | `trade` | Emerging (1) |
| **Development Economics** | **Pillar** = merge `health` + `welfare` + capitation/subnational welfare; anchor *Primary-Health Capitation* | `health`+`welfare` | Emerging→Pillar |
| **Political Economy** | **Reserved stub** (noindex) until first piece | `political` | Stub (0) |
| *Banking & Finance* (not in priority list, but real content) | Keep as **Emerging hub**; anchor *Tier-2 Banks Recapitalisation* | `banking` | Emerging (2) |
| *Behavioural Economics* (empty) | **Retire or reserve** (noindex) — not on priority list, no content | `behavioural` | Stub (0) |

**Net effect:** ~4 pillars (Nigeria's Economy, Monetary Policy & FX, Fiscal Policy, Development Economics) + ~4 emerging hubs (Inflation, Energy, Labour, Trade, Banking) + theme tags (Exchange Rates, Public Finance, Taxation-when-live) + reserved stubs (Taxation, Political Economy, Behavioural). No page ships thin.

### 4.3 Taxonomy change, redirects & URL safety

- **Article URLs do not change** (`/articles/[slug]` is topic-independent). ✅ requirement met.
- **Topic slug changes** (e.g. `subsidy` → `energy-economics`, merging `subnation` into `fiscal-policy`) **do** move `/topics/[slug]` URLs → must ship **301 redirects** old→new and update the sitemap. A slug-alias table is included in the implementation plan.
- Re-filing an article to a new topic changes which hub lists it but **not** its URL or text.
- Any merge/rename needs **editorial approval** (it is an editorial taxonomy decision), hence this report-first step.

---

## 5 · Per-hub specification

For each hub: introduction (draft — **editorial sign-off required**, contains **no statistics**), foundational pick (by real signals), article organisation, related topics, and primary-data sources (**official portals to be URL-verified before shipping — we link to sources, never assert numbers**).

> Introductions below are *framing drafts*. They describe scope and why the subject matters; they contain zero invented figures and must be reviewed by an editor before publication.

### 5.1 Monetary Policy & FX  *(pillar — from `fx`)*
- **Intro (draft):** "How the Central Bank sets the price of money and manages the naira — interest-rate decisions, the FX windows, liquidity, and the gap between official data and the market as traders actually see it. Our coverage reads the primary record: MPC communiqués, NAFEM disclosures and dealer-level flow."
- **Foundational:** *The Phantom Liquidity in Nigeria's FX Window* (3,120w, 12 refs, 2 figures, 2 responses) → feature as the hub's anchor with a "Start here" label.
- **Then:** the two response pieces grouped as *"The debate"* (they rebut the anchor).
- **Theme tags:** Exchange Rates, Liquidity, NAFEM.
- **Related topics:** Fiscal Policy, Inflation, Banking & Finance.
- **Primary data (verify URLs):** CBN — Monetary Policy / MPC communiqués; CBN Statistics Database; FMDQ Securities Exchange (FX reference rates). Plus the anchor article's own 12 references (already in DB, author-supplied).

### 5.2 Fiscal Policy & Public Finance  *(pillar — merge `fiscal` + `subnation`)*
- **Intro (draft):** "Government spending, borrowing and the federation's finances — federal and state budgets, FAAC allocations, debt sustainability and the fiscal space behind every policy choice."
- **Foundational:** *Six States Are Insolvent on Any Reasonable Definition — The FAAC Cushion* (2,200w).
- **Theme tags:** Public Finance, FAAC, Subnational, Debt, Taxation *(when live)*.
- **Related topics:** Monetary Policy & FX, Energy Economics, Development Economics.
- **Primary data (verify):** DMO (public debt); OAGF/FAAC disbursements; Budget Office of the Federation; NBS (GDP, internally-generated revenue).

### 5.3 Development Economics  *(pillar — merge `health` + `welfare` + subnational welfare)*
- **Intro (draft):** "Growth, poverty, human capital and service delivery — primary health, social protection and the subnational institutions where development is won or lost."
- **Foundational:** *The Quiet Collapse of Primary-Health Capitation in Eight Northern States* (1,980w).
- **Theme tags:** Health Economics, Welfare, Human Capital.
- **Related topics:** Fiscal Policy, Labour Economics, Inflation.
- **Primary data (verify):** NBS (living standards / poverty); NPHCDA (primary health); World Bank Nigeria data; NEITI where extractive-revenue linked.

### 5.4 Inflation  *(emerging hub — promote from `labour`)*
- **Intro (draft):** "Why prices rise unevenly across Nigeria — headline vs. core, food vs. non-food, and the regional divergence that national averages hide."
- **Foundational:** *The Northern Inflation Divergence Is Not a Measurement Artefact* (1,980w).
- **Theme tags:** CPI, Food Inflation, Regional.
- **Related topics:** Monetary Policy & FX, Labour Economics, Energy Economics.
- **Primary data (verify):** NBS CPI / inflation report; CBN inflation expectations.

### 5.5 Energy Economics  *(emerging hub — from `subsidy`)*
- **Intro (draft):** "The economics of fuel and power — subsidy, cost-recovery pricing, and who actually pays."
- **Foundational:** *Three Years After Removal, The Subsidy Is Back. We Just Stopped Calling It That* (2,400w, 1 response).
- **Related topics:** Fiscal Policy, Monetary Policy & FX, Inflation.
- **Primary data (verify):** NNPC Ltd; NMDPRA (downstream); NBS (PMS price watch); NEITI.

### 5.6 Labour Economics  *(emerging hub — `labour` minus Inflation)*
- **Intro (draft):** "Wages, work and the real value of pay — minimum-wage policy, informal employment and the gap between nominal and real incomes."
- **Foundational:** *The ₦70,000 Minimum Wage, in Real Terms, Is Already Below the 2019 Floor* (1,540w).
- **Related topics:** Inflation, Development Economics, Fiscal Policy.
- **Primary data (verify):** NBS Labour Force Survey; NSITF; ILO Nigeria.

### 5.7 Trade & AfCFTA  *(emerging hub — `trade`)*
- **Intro (draft):** "Nigeria in the continental market — AfCFTA implementation, customs, non-tariff barriers and the distance between signed agreements and cleared containers."
- **Foundational:** *AfCFTA's Quiet Failure at the Customs Counter* (1,760w).
- **Related topics:** Fiscal Policy, Energy Economics, Monetary Policy & FX.
- **Primary data (verify):** AfCFTA Secretariat; Nigeria Customs Service; NBS foreign-trade report.

### 5.8 Banking & Finance  *(emerging hub — `banking`)*
- **Intro (draft):** "Banks, capital and credit — recapitalisation, risk-weighted assets and financial-system stability."
- **Foundational:** *The Tier-2 Banks Will Not All Make the Recapitalisation Deadline* (2,640w, 1 response).
- **Related topics:** Monetary Policy & FX, Fiscal Policy.
- **Primary data (verify):** CBN banking supervision / financial-stability reports; NGX; NDIC.

### 5.9 Nigeria's Economy  *(flagship pillar — curation)*
- **Intro (draft):** "The whole picture — our running analysis of Nigeria's economy across money, fiscal policy, prices, energy, labour and trade."
- **Content:** curated "best of" (the foundational anchors above) + most-recent across all hubs; links out to every pillar. Acts as the authoritative entry point and internal-linking spine.
- **Primary data (verify):** CBN, NBS, DMO, Budget Office (top-level portals).

### 5.10 Reserved stubs — Taxation, Political Economy (and Behavioural)
- **No articles → no indexable page.** Render a `noindex` "Coverage developing" state: one-paragraph scope statement, a call for contributions (`/contribute`), and links to the nearest pillar(s) and any adjacent published pieces. Keep the slug reserved so the future hub inherits its history. **No placeholder/filler articles.**

---

## 6 · Page-template requirements (maps the brief's 13 points)

Concrete spec for the `/topics/[slug]` template. Items marked ✅ exist; ◻ to build.

| # | Requirement | Design |
|---|---|---|
| 1 | Audit existing articles | §2 (done, read-only) |
| 2 | Identify overlapping categories | §3 (done) |
| 3 | Useful topic introduction | ◻ Intro block from `Topic.description` (populate per §5, editor-approved). **Gate: no hub ships without a real intro.** |
| 4 | Organise related articles | ◻ Two groups: **"Start here / foundational"** (ranked by real signals) then **"All analysis"** (chronological). Response pieces grouped under their anchor. |
| 5 | Highlight foundational analysis | ◻ "Start here" callout = top piece by composite signal (words + references + figures + responses + views) — **all real fields, no fabrication**. |
| 6 | Link to relevant primary data | ◻ "Primary data & sources" rail: (a) the topic's **official source list** (§5, URL-verified), plus (b) **References already attached** to the hub's articles (author-supplied URLs in DB). We link to sources; we never restate figures. |
| 7 | Clear article navigation | ◻ Sticky section switch (Foundational / Latest / Debate); readable list cards with kicker, deck, byline, date, read-time. |
| 8 | Related-topic links | ◻ "Related topics" rail from a curated adjacency map (§5). |
| 9 | Optimise page metadata | ✅ title/description/OG/canonical/BreadcrumbList already added; ◻ extend description to use the new intro; add `CollectionPage` + `ItemList` JSON-LD. |
| 10 | Improve internal linking | ◻ Hub↔hub (related rail), hub→flagship ("Nigeria's Economy"), article→hub (already), flagship→all; sub-nav shows **only non-empty hubs**. |
| 11 | Handle empty categories gracefully | ◻ 0-article topics → `noindex` + "coverage developing" state (§5.10); **remove empty hubs from nav**; never a thin indexable list. |
| 12 | Crawlable pagination | ◻ Real paginated routes `/topics/[slug]?page=n` (or `/topics/[slug]/page/[n]`) with server-rendered `<a>` links and `rel="next/prev"`; self-canonical per page. (Not needed at current volumes but required before hubs grow.) |
| 13 | Preserve canonical article URLs | ✅ articles are not nested under topics; re-filing changes listing only. Topic-slug renames ship with 301s (§4.3). |

---

## 7 · Internal-linking plan

- **Spine:** `Nigeria's Economy` flagship links to all pillars; every pillar links back to it.
- **Adjacency (related-topic rails):** Monetary Policy↔Inflation↔Fiscal Policy↔Energy; Fiscal Policy↔Development Economics↔Labour; Trade↔Fiscal↔Energy; Banking↔Monetary Policy.
- **Article→theme:** surface the article `kicker` as a theme chip linking to the pillar's theme filter.
- **Homepage "Explore topics"** (just rebuilt) should point at the **consolidated pillars**, not the raw 11 buckets, once the taxonomy lands.
- **Sitemap:** include only indexable hubs (pillars + emerging); exclude noindex stubs and theme-filter URLs (which canonical to their pillar).

---

## 8 · Implementation plan (staged — pending approval)

**Phase A — Non-destructive, no taxonomy change (safe to ship immediately)**
1. Build the richer template: intro block, foundational callout (real signals), related-topics rail, primary-data rail, `CollectionPage`/`ItemList` JSON-LD.
2. Populate `Topic.description` for the **non-empty** topics with editor-approved intros (§5).
3. Empty topics → `noindex` + graceful state; drop empty topics from nav and sitemap.
4. Add crawlable pagination (even if inert at current counts).

**Phase B — Taxonomy consolidation (needs editorial sign-off + redirects)**
5. Rename/merge slugs per §4.2 (`subsidy`→`energy-economics`, merge `subnation`→`fiscal-policy`, split `labour`→`labour-economics` + `inflation`, merge `health`+`welfare`→`development-economics`, retarget `fx`→`monetary-policy` with FX theme).
6. Ship 301 redirects old→new topic slugs; update sitemap, drawer nav, homepage "Explore topics", and any in-article topic links.
7. Add the **Nigeria's Economy** flagship hub.
8. Re-file scattered articles to their pillar (listing only; URLs/text unchanged).

**Phase C — Verification**
9. Verify every verified-source URL resolves; confirm no hub renders without an intro; confirm empty stubs are `noindex`; crawl for broken internal links; regression-test metadata/canonical/redirects.

---

## 9 · Risks & required sign-offs

- **Editorial sign-off required** for: (a) all topic introductions in §5, (b) the taxonomy merges/renames, (c) the per-topic primary-data source lists. These are editorial decisions, not mechanical ones.
- **Redirects:** topic-slug renames without 301s would drop existing topic rankings — Phase B must land redirects atomically.
- **Thin-page risk if rushed:** shipping all 12 priority topics as separate hubs now would create doorway pages. The depth-gated tiering (§4.1) is the safeguard.
- **Data-source accuracy:** we link only to official portals, verified at build; we never transcribe or infer statistics.

---

## 10 · Explicitly not doing

- ✗ No invented economic statistics anywhere (intros and rails are framing + verified source links only).
- ✗ No filler or auto-generated articles to "fill" empty topics — empty hubs get a noindex state and a contribution invite instead.
- ✗ No edits to any author's argument or article text.
- ✗ No changes to canonical article URLs.

---

*Prepared as the required architecture report ahead of implementation. On approval of §4 (taxonomy) and the §5 introductions/sources, Phase A can be implemented immediately and non-destructively; Phase B follows with redirects.*
