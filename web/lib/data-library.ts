// ═══════════════════════════════════════════════════════════════════
// Economic Data Library — typed, validated dataset registry.
//
// Datasets live as version-controlled JSON under content/data/*.json and are
// validated here with zod at load time. Validation enforces the governance
// rules from docs/DATA_LIBRARY_SPEC.md §6 — malformed or rule-violating data
// throws loudly rather than shipping silently.
// ═══════════════════════════════════════════════════════════════════

import { z } from 'zod'
import inflationCpiAnnual from '@/content/data/inflation-consumer-prices-annual.json'
import exchangeRateUsdAnnual from '@/content/data/exchange-rate-usd-official-annual.json'
import publicDebtDmo from '@/content/data/public-debt-dmo.json'
import gdpCurrentUsd from '@/content/data/gdp-current-usd-annual.json'
import gdpConstantUsd from '@/content/data/gdp-constant-usd-annual.json'
import governmentRevenueFaac from '@/content/data/government-revenue-faac.json'
import interestRatesCbn from '@/content/data/interest-rates-cbn.json'
import tradeExportsUsd from '@/content/data/trade-merchandise-exports-usd-annual.json'
import tradeImportsUsd from '@/content/data/trade-merchandise-imports-usd-annual.json'
import unemploymentIloModelled from '@/content/data/unemployment-ilo-modelled-annual.json'
import energyCostsNbs from '@/content/data/energy-costs-nbs.json'

// ─── Schema ────────────────────────────────────────────────────────

export const ObservationStatus = z.enum([
  'OFFICIAL',   // the national statistics office's own published figure
  'PROVISIONAL',
  'REVISED',
  'ESTIMATE',   // modelled/forecast — never presented as official
  'REPORTED',   // compiled/republished by an aggregator (e.g. World Bank)
])

export const ValueType = z.enum([
  'rate',    // a percentage change / ratio (e.g. inflation %)
  'nominal', // a current-price level (naira/USD of the day)
  'real',    // an inflation-adjusted / constant-price level
  'index',   // an index number (e.g. CPI level, base = 100)
])

const ObservationSchema = z.object({
  period: z.string().min(1),          // e.g. "2024" or "2024-06"
  value: z.number().nullable(),       // null = missing; NEVER interpolated
  status: ObservationStatus,
  note: z.string().nullable().optional(),
})

const SourceSchema = z.object({
  name: z.string(),
  organization: z.string(),
  indicator: z.string().optional(),
  url: z.string().url(),
  apiUrl: z.string().url().optional(),
  retrievedAt: z.string(),
  sourceLastUpdated: z.string().optional(),
  license: z.string(),
  licenseUrl: z.string().url().optional(),
  attribution: z.string(),
  permission: z.string().nullable().optional(),
})

export const DatasetKind = z.enum([
  'series',    // re-hosted, chartable observations (licence permits)
  'reference', // link-only source guide: no re-hosted figures
])

export const DatasetSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    kind: DatasetKind.default('series'),
    title: z.string(),
    shortTitle: z.string().optional(),
    category: z.string(),
    description: z.string(),
    unit: z.string(),
    unitLabel: z.string(),
    valueType: ValueType,            // mandatory — no ambiguous "number"
    frequency: z.string(),
    downloadable: z.boolean(),       // derived from licence
    source: SourceSchema,
    primarySourceNote: z.string().optional(),
    methodology: z.string(),
    revisionPolicy: z.string().optional(),
    caveats: z.array(z.string()).default([]),
    relatedTopicSlugs: z.array(z.string()).default([]),
    /** Sibling datasets to cross-link (e.g. nominal ↔ real of the same measure). */
    relatedDatasetSlugs: z.array(z.string()).default([]),
    /** For `reference` datasets: the series the official source publishes. */
    sourceSeries: z.array(z.string()).default([]),
    observations: z.array(ObservationSchema).default([]),
  })
  .superRefine((d, ctx) => {
    // A re-hosted series must carry observations; a reference must not (we do
    // not re-host figures for link-only sources).
    if (d.kind === 'series' && d.observations.length === 0) {
      ctx.addIssue({ code: 'custom', message: `Series "${d.slug}" has no observations` })
    }
    if (d.kind === 'reference' && d.observations.length > 0) {
      ctx.addIssue({ code: 'custom', message: `Reference "${d.slug}" must not re-host observations` })
    }
    if (d.kind === 'reference' && d.downloadable) {
      ctx.addIssue({ code: 'custom', message: `Reference "${d.slug}" cannot be downloadable` })
    }
    // Invariant: unique, sorted periods (no silent de-dup / reordering).
    const periods = d.observations.map((o) => o.period)
    if (new Set(periods).size !== periods.length) {
      ctx.addIssue({ code: 'custom', message: `Duplicate periods in "${d.slug}"` })
    }
    const sorted = [...periods].sort()
    if (periods.some((p, i) => p !== sorted[i])) {
      ctx.addIssue({ code: 'custom', message: `Observations in "${d.slug}" must be sorted by period ascending` })
    }
  })

export type Dataset = z.infer<typeof DatasetSchema>
export type Observation = z.infer<typeof ObservationSchema>

// ─── Registry (validated at module load) ───────────────────────────

const RAW_DATASETS: unknown[] = [
  inflationCpiAnnual,
  exchangeRateUsdAnnual,
  publicDebtDmo,
  gdpCurrentUsd,
  gdpConstantUsd,
  governmentRevenueFaac,
  interestRatesCbn,
  tradeExportsUsd,
  tradeImportsUsd,
  unemploymentIloModelled,
  energyCostsNbs,
]

const DATASETS: Dataset[] = RAW_DATASETS.map((raw) => {
  const parsed = DatasetSchema.safeParse(raw)
  if (!parsed.success) {
    throw new Error(
      `Invalid dataset in content/data: ${JSON.stringify(parsed.error.issues, null, 2)}`,
    )
  }
  return parsed.data
})

export function listDatasets(): Dataset[] {
  return [...DATASETS].sort((a, b) => a.title.localeCompare(b.title))
}

export function getDataset(slug: string): Dataset | undefined {
  return DATASETS.find((d) => d.slug === slug)
}

// ─── Serialisation ─────────────────────────────────────────────────

function csvEscape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/**
 * CSV with a provenance header so a downloaded file is self-describing and
 * correctly attributed. Missing values render as an empty cell — not zero,
 * not interpolated.
 */
export function toCSV(d: Dataset): string {
  const header = [
    `# ${d.title}`,
    `# Unit: ${d.unitLabel} (${d.valueType})`,
    `# Source: ${d.source.attribution}`,
    `# Licence: ${d.source.license}`,
    `# Retrieved: ${d.source.retrievedAt}${d.source.sourceLastUpdated ? ` · Source last updated: ${d.source.sourceLastUpdated}` : ''}`,
    `# Note: missing values are left blank and are never interpolated.`,
  ].join('\n')
  const rows = [
    'period,value,status,note',
    ...d.observations.map((o) =>
      [
        csvEscape(o.period),
        o.value === null ? '' : String(o.value),
        o.status,
        csvEscape(o.note ?? ''),
      ].join(','),
    ),
  ].join('\n')
  return `${header}\n${rows}\n`
}

/** Canonical JSON download (the stored record, pretty-printed). */
export function toJSON(d: Dataset): string {
  return JSON.stringify(d, null, 2)
}
