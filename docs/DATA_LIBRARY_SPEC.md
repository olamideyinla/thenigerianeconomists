# The Nigerian Economists — Economic Data Library

## Technical specification (v1)

**Prepared:** 27 December 2026
**Author role:** data engineering · economics research · data visualisation
**Status:** Specification + one verified pilot dataset implemented (Inflation). All other datasets are *planned* and must not ship until a verified source is ingested.

> **Governance first.** This library exists to make Nigerian economic data easier to *understand, explore and cite* — not to republish numbers we cannot stand behind. The non-negotiable rules in §6 (no fabrication, no silent interpolation, no mixing incompatible series, no nominal/real confusion, no estimates-as-official) are enforced in code (`lib/data-library.ts` + tests), not just documented.

---

## 1 · Authoritative sources & licensing (verified)

Licensing determines **whether we may host a downloadable copy or must link-to-source only.** This was checked, not assumed.

| Source | Role | Machine-readable? | Licence | Can we host a download? |
|---|---|---|---|---|
| **World Bank Open Data** | Cross-country aggregator (compiles from IMF/national sources) | ✅ REST API (`api.worldbank.org/v2`) | **CC BY 4.0** (+ attribution addendum) | **Yes** — with attribution `The World Bank: <dataset>: <source>` |
| **IMF** (WEO / IFS) | Macro aggregator & forecasts | ✅ API / bulk | Attribution; redistribution terms vary by dataset | Case-by-case — verify per series |
| **African Development Bank** | Regional aggregator | Portal / some API | Open-data portal, attribution | Case-by-case |
| **National Bureau of Statistics (NBS)** | **Primary national source** — CPI/inflation, GDP, trade, labour | Reports (PDF/XLSX), microdata portal | **Restrictive**: *"data will not be redistributed or sold… without written agreement"* | **No** — cite + link only; do **not** re-host |
| **Central Bank of Nigeria (CBN)** | **Primary** — exchange rates, interest/policy rates, monetary stats | Statistics DB, PDFs | No explicit open licence published | **No** by default — cite + link; confirm in writing before hosting |
| **Debt Management Office (DMO)** | **Primary** — public debt | Reports (PDF/XLSX) | No explicit open licence | **No** by default — cite + link |
| **Federal Ministry of Finance / Budget Office / OAGF** | **Primary** — revenue, budgets, FAAC | Reports | No explicit open licence | **No** by default — cite + link |

**Implications encoded in the model:**
- Every dataset records a `downloadable` boolean derived from its licence. Download routes **refuse** to serve a non-downloadable series (link-to-source instead).
- For Nigerian-primary series (NBS/CBN/DMO/FMF) we **link to the official release** and may display the figures with full citation, but we **do not** offer a re-hosted file unless written permission is on record (tracked in `source.permission`).
- World Bank (CC BY 4.0) is the preferred source for *downloadable, reproducible* long series, always labelled as World Bank-compiled and pointing at the national primary where relevant.

**Verified pilot endpoint** (reproducible):
`https://api.worldbank.org/v2/country/NGA/indicator/FP.CPI.TOTL.ZG?format=json` — "Inflation, consumer prices (annual %)", last updated 2026-12-16.

---

## 2 · Proposed datasets & their primary sources

| Dataset | Primary (authoritative) source | Downloadable source for library | Key hazard to flag |
|---|---|---|---|
| **Inflation** ✅ *pilot* | NBS CPI (rebased **2024=100** in 2025) | World Bank `FP.CPI.TOTL.ZG` (CC BY) | Rebasing breaks comparability; rate ≠ index level |
| GDP | NBS (rebased series) | World Bank `NY.GDP.MKTP.*` | Nominal vs real; rebasing; USD vs NGN |
| Exchange Rates | CBN / FMDQ (official window) | CBN (link-only) | Official vs parallel; period-avg vs end-period |
| Government Revenue | OAGF / FMF / FAAC | Link-only | Gross vs net; federation vs FG-retained |
| Public Debt | DMO | Link-only (DMO) / World Bank DOD | External vs domestic; FX valuation effects |
| Interest Rates | CBN (MPR, interbank) | CBN (link-only) | Policy rate ≠ market/lending rate |
| Trade | NBS foreign-trade / Customs | World Bank / link-only | Goods vs services; re-exports; HS revisions |
| Employment | NBS Labour Force Survey | World Bank ILO-modelled | **Methodology change 2023**; modelled vs surveyed |
| Energy Costs | NMDPRA / NBS price watch / NNPC | Link-only | Regulated vs market; subsidy treatment |

Only **Inflation** ships now. Each other row ships only after its source file is ingested and verified (§5).

---

## 3 · Data model

Datasets are **version-controlled JSON files** under `web/content/data/<slug>.json`, loaded and **validated at load time** with a zod schema (`lib/data-library.ts`). Version control gives us an auditable revision history; validation makes malformed or governance-violating data fail loudly.

```jsonc
{
  "slug": "inflation-consumer-prices-annual",
  "title": "Nigeria inflation (consumer prices, annual %)",
  "category": "Inflation",
  "description": "…",
  "unit": "%",
  "unitLabel": "Annual %, period average",
  "valueType": "rate",            // rate | nominal | real | index — never ambiguous
  "frequency": "Annual",
  "downloadable": true,            // derived from licence
  "source": {
    "name": "World Bank Open Data",
    "organization": "The World Bank",
    "indicator": "FP.CPI.TOTL.ZG",
    "url": "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG?locations=NG",
    "apiUrl": "https://api.worldbank.org/v2/country/NGA/indicator/FP.CPI.TOTL.ZG?format=json",
    "retrievedAt": "2026-12-27",
    "sourceLastUpdated": "2026-12-16",
    "license": "CC BY 4.0",
    "licenseUrl": "https://data.worldbank.org/summary-terms-of-use",
    "attribution": "The World Bank: World Development Indicators: Inflation, consumer prices (annual %) (FP.CPI.TOTL.ZG)",
    "permission": null            // written permission ref for restrictive sources
  },
  "primarySourceNote": "The authoritative national source is the NBS CPI…",
  "methodology": "…",
  "revisionPolicy": "…",          // e.g. NBS 2024=100 rebasing
  "caveats": ["rate not index level", "latest year may be a World Bank estimate"],
  "relatedTopicSlugs": ["inflation", "monetary-policy"],
  "observations": [
    { "period": "2024", "value": 33.24, "status": "REPORTED", "note": null }
    // value may be null (missing) — NEVER interpolated
  ]
}
```

**Observation `status`** (enum): `OFFICIAL` · `PROVISIONAL` · `REVISED` · `ESTIMATE` · `REPORTED`.
- `REPORTED` = compiled/published by an aggregator (e.g. World Bank) rather than the national statistics office's own print.
- Missing periods are represented by `value: null` (or simply omitted) — **never** filled.

Loader invariants (enforced in code + tests):
1. `period` values are unique and sorted.
2. `valueType` is explicit (no "number" fallback).
3. Each observation has a `status`.
4. `null` values pass through untouched (no interpolation).
5. A series carries exactly one `unit`/`valueType`; two methodologies ⇒ two datasets, never merged.

---

## 4 · Page & UX spec (maps the 12 per-dataset requirements)

Route group: `/data` (index) and `/data/[slug]` (dataset), inside the reader layout (header/footer, theme-aware, mobile-first).

| # | Requirement | Implementation |
|---|---|---|
| 1 | Original source | `source` block + visible "Source" line + link |
| 2 | Publication dates | `source.sourceLastUpdated` + `source.retrievedAt` shown |
| 3 | Measurement units | `unit` + `unitLabel` on axis, table header, and metadata |
| 4 | Update frequency | `frequency` shown; index badges it |
| 5 | Methodology | `methodology` prose section |
| 6 | Revisions | `revisionPolicy` section (e.g. rebasing); `REVISED`/`ESTIMATE` row flags |
| 7 | Accessible visualisation | `DatasetChart` (recharts, responsive) **plus** a real `<table>` as the accessible source of truth; chart has `role`/`aria-label`, table is always present |
| 8 | Source attribution | Required attribution string + licence badge + link |
| 9 | Downloads where permitted | `/api/data/[slug]?format=csv\|json` — **refuses** when `downloadable: false`, linking to source instead |
| 10 | Linked articles | Articles pulled from `relatedTopicSlugs` (real, published, gated) — no hardcoded slugs |
| 11 | Explanatory notes | `caveats[]` + `primarySourceNote` rendered as notes |
| 12 | Mobile responsiveness | Responsive chart container; table scrolls in its own `overflow-x`; mobile-first CSS |

Plus SEO: schema.org **`Dataset`** JSON-LD (name, description, license, creator, temporalCoverage, distribution, measurementTechnique) and canonical/OG via the existing `lib/seo` helpers.

---

## 5 · Ingestion workflow (per new dataset)

1. Identify the **primary** source and the **licence** (host vs link-only).
2. Retrieve from the authoritative endpoint; record `retrievedAt` + `sourceLastUpdated` + exact `apiUrl`/document URL.
3. Transcribe observations **1:1** with per-row `status`; leave gaps as `null`.
4. Write `methodology`, `revisionPolicy`, `caveats`, `valueType`, `unit`.
5. `DatasetSchema.parse` must pass (CI test); fix data, never loosen the schema.
6. Editorial review of methodology/notes; confirm attribution + download eligibility.
7. Add `relatedTopicSlugs`; the page links live articles automatically.

---

## 6 · Non-negotiable governance rules (enforced)

- **No fabricated observations.** Only transcribed, sourced values; gaps stay empty.
- **No silent interpolation.** `null` renders as a visible gap in the chart and a dash in the table.
- **No combining incompatible series.** Rebased/re-methodologised data is a *separate* dataset; the model allows exactly one unit/valueType per series.
- **No nominal/real confusion.** `valueType` is mandatory and surfaced; inflation is a `rate`, not an index level or a naira figure.
- **No estimates-as-official.** Aggregator/forecast values carry `REPORTED`/`ESTIMATE` status and a caveat; only the NSO's own print may be `OFFICIAL`.

---

## 7 · Pilot

**Inflation — consumer prices (annual %)**, World Bank `FP.CPI.TOTL.ZG`, CC BY 4.0, downloadable. Chosen because it is verifiable (reproducible API), licence-clean for downloads, and rich enough to exercise every governance rule (rate ≠ index; World Bank-reported ≠ NBS-official; NBS 2024=100 rebasing documented as a comparability break).

See the live implementation: dataset JSON in `web/content/data/`, library in `web/lib/data-library.ts`, pages under `web/app/(site)/(reader)/data/`.

## 8 · Roadmap

1. **Inflation** (pilot) ✅
2. Exchange Rates (CBN, link-only) · Public Debt (DMO, link-only) — primary-source, link-only pattern.
3. GDP · Trade · Employment (World Bank downloadable long series + NBS primary link).
4. Government Revenue · Interest Rates · Energy Costs (link-only; permission-dependent hosting).

Each step: spec row → verified ingestion → schema passes → editorial review → ship.

---

*Sources consulted for licensing: World Bank Summary Terms of Use (CC BY 4.0); NBS Terms & Conditions (restrictive redistribution). Verified 27 December 2026.*
