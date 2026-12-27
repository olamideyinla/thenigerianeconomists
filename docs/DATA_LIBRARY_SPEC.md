# The Nigerian Economists — Economic Data Library

## Technical specification (v1)

**Prepared:** 27 December 2026
**Author role:** data engineering · economics research · data visualisation
**Status:** Specification + **all nine proposed datasets implemented** (11 dataset pages). Launched from the Inflation pilot and scaled; every value verified against the World Bank API or published as a documented link-only source. Any future dataset ships only after a verified source is ingested (§5).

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

## 2 · Datasets & their primary sources

**All nine proposed datasets are now implemented** (11 dataset pages — GDP and Trade ship as two series each). ✅ = live; access shows whether the library hosts a downloadable copy or links to source.

| Dataset | Status | Primary (authoritative) source | Library source / access | Key hazard flagged |
|---|---|---|---|---|
| **Inflation** | ✅ `rate` | NBS CPI (rebased **2024=100** in 2025) | World Bank `FP.CPI.TOTL.ZG` — **download** (CC BY) | Rebasing breaks comparability; rate ≠ index level |
| **GDP** | ✅ `nominal` + `real` | NBS (rebased series) | World Bank `NY.GDP.MKTP.CD` / `.KD` — **download** | Nominal vs real (nominal falls on float while real rises); rebasing |
| **Exchange Rates** | ✅ `nominal` | CBN / FMDQ (official window) | World Bank `PA.NUS.FCRF` — **download**; CBN/FMDQ link-only | Official vs parallel; 2023 float; period-average |
| **Government Revenue** | ✅ `reference` | OAGF / FMF / FAAC | **Link-only** (OAGF/NBS) | Gross federation allocation ≠ FG-retained ≠ total revenue |
| **Public Debt** | ✅ `reference` | DMO | **Link-only** (DMO) | External vs domestic; FX valuation; stock vs service |
| **Interest Rates** | ✅ `reference` | CBN (MPR, interbank) | **Link-only** (CBN) | Policy rate ≠ market/lending; nominal vs real |
| **Trade** | ✅ `nominal` ×2 | NBS foreign-trade / Customs | World Bank `TX/TM.VAL.MRCH.CD.WT` — **download**; NBS/Customs link-only | Merchandise (goods only) vs services; re-exports; HS revisions |
| **Employment** | ✅ `rate` | NBS Labour Force Survey | World Bank `SL.UEM.TOTL.ZS` (ILO-modelled) — **download** | **Methodology change 2023**; modelled (all `ESTIMATE`) vs surveyed |
| **Energy Costs** | ✅ `reference` | NMDPRA / NBS price watch / NNPC | **Link-only** (NBS) | Regulated vs market; subsidy treatment; product mix |

> Note on availability: the World Bank **national-accounts** trade series (trade %GDP, exports/imports of goods & services) were **null** for Nigeria in the ingested vintage, so Trade uses the populated WTO/Comtrade **merchandise** series — a documented substitution, not an interpolation.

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

## 7 · Pilot → full library

The library launched with **Inflation — consumer prices (annual %)** (World Bank `FP.CPI.TOTL.ZG`, CC BY 4.0) as the pilot: verifiable via the reproducible API, licence-clean for downloads, and rich enough to exercise every governance rule (rate ≠ index; World Bank-reported ≠ NBS-official; NBS 2024=100 rebasing as a comparability break). The same vertical slice — JSON record → zod validation → chart + table + downloads + attribution + related content — then scaled to all nine proposed datasets.

Live implementation: dataset records in `web/content/data/*.json`, the validated registry in `web/lib/data-library.ts`, pages under `web/app/(site)/(reader)/data/`, download handler at `web/app/api/data/[slug]/route.ts`, tests in `web/__tests__/data-library.test.ts`.

## 8 · Roadmap — delivered

All phases shipped (11 dataset pages; `/data` "in the pipeline" list is empty):

1. ✅ **Inflation** (pilot) — downloadable `rate`.
2. ✅ **Exchange Rates** (downloadable `nominal`) · **Public Debt** (link-only `reference`) — established both patterns.
3. ✅ **GDP** (downloadable `nominal` + `real`, cross-linked) · **Trade** (downloadable `nominal` ×2, merchandise) · **Employment** (downloadable `rate`, all `ESTIMATE`).
4. ✅ **Government Revenue** · **Interest Rates** · **Energy Costs** — link-only `reference` sources.

All four value types (`rate`, `nominal`, `real`, `index`) and both access patterns (downloadable / link-only) are modelled. `index` is defined but not yet populated (a candidate: an NBS CPI *index level* once licence permits).

### Future additions
Each follows the same path: spec row → verified ingestion → `DatasetSchema.parse` passes → editorial review → ship. Candidates: higher-frequency series (monthly CPI, daily FX) if a licence permits re-hosting; sub-national breakdowns; obtaining written NBS/CBN/DMO permission to convert a `reference` into a downloadable `series`.

---

*Sources consulted for licensing: World Bank Summary Terms of Use (CC BY 4.0); NBS Terms & Conditions (restrictive redistribution). Verified 27 December 2026. All World Bank values retrieved from the public API (source last updated 2026-12-16).*
