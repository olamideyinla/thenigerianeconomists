/**
 * Governance tests for the economic data library.
 * These enforce the non-negotiable rules from docs/DATA_LIBRARY_SPEC.md §6.
 */

import { describe, it, expect } from 'vitest'
import {
  listDatasets,
  getDataset,
  toCSV,
  toJSON,
  DatasetSchema,
} from '../lib/data-library'

describe('registry loads and validates', () => {
  it('exposes at least the inflation pilot', () => {
    const all = listDatasets()
    expect(all.length).toBeGreaterThanOrEqual(1)
    expect(getDataset('inflation-consumer-prices-annual')).toBeDefined()
  })

  it('every dataset passes the schema (valueType, units, source, status)', () => {
    for (const d of listDatasets()) {
      expect(() => DatasetSchema.parse(d)).not.toThrow()
      expect(['rate', 'nominal', 'real', 'index']).toContain(d.valueType)
      expect(d.unit).toBeTruthy()
      expect(d.source.attribution).toBeTruthy()
    }
  })

  it('includes the exchange-rate dataset, typed as a nominal price (not a rate)', () => {
    const fx = getDataset('exchange-rate-usd-official-annual')
    expect(fx).toBeDefined()
    expect(fx!.valueType).toBe('nominal')
    expect(fx!.unit).toBe('NGN/US$')
    // The 2023 float must be documented, not silently smoothed.
    expect(fx!.caveats.join(' ')).toMatch(/float/i)
  })

  it('public debt (DMO) is a link-only reference with no re-hosted figures', () => {
    const debt = getDataset('public-debt-dmo')
    expect(debt).toBeDefined()
    expect(debt!.kind).toBe('reference')
    expect(debt!.downloadable).toBe(false)
    expect(debt!.observations.length).toBe(0)
    expect(debt!.sourceSeries.length).toBeGreaterThan(0)
  })

  it('rejects a reference that tries to re-host observations', () => {
    const bad = {
      ...getDataset('public-debt-dmo')!,
      observations: [{ period: '2024', value: 1, status: 'OFFICIAL' as const }],
    }
    expect(DatasetSchema.safeParse(bad).success).toBe(false)
  })

  it('rejects a reference marked downloadable', () => {
    const bad = { ...getDataset('public-debt-dmo')!, downloadable: true }
    expect(DatasetSchema.safeParse(bad).success).toBe(false)
  })

  it('ships GDP as distinct nominal and real series that never merge', () => {
    const nominal = getDataset('gdp-current-usd-annual')
    const real = getDataset('gdp-constant-usd-annual')
    expect(nominal?.valueType).toBe('nominal')
    expect(real?.valueType).toBe('real')
    // Cross-linked to each other so readers don't confuse them.
    expect(nominal!.relatedDatasetSlugs).toContain('gdp-constant-usd-annual')
    expect(real!.relatedDatasetSlugs).toContain('gdp-current-usd-annual')
  })

  it('GDP integrity check: 2015 base-year value matches in both series', () => {
    const nominal = getDataset('gdp-current-usd-annual')!
    const real = getDataset('gdp-constant-usd-annual')!
    const n2015 = nominal.observations.find((o) => o.period === '2015')!.value
    const r2015 = real.observations.find((o) => o.period === '2015')!.value
    expect(n2015).toBe(r2015)
  })

  it('government revenue (FAAC) is link-only and flags gross ≠ FG-retained', () => {
    const rev = getDataset('government-revenue-faac')
    expect(rev).toBeDefined()
    expect(rev!.kind).toBe('reference')
    expect(rev!.downloadable).toBe(false)
    expect(rev!.observations.length).toBe(0)
    // The critical caveat: FAAC gross allocation is not FG retained revenue.
    expect(rev!.caveats.join(' ')).toMatch(/retained revenue/i)
  })

  it('interest rates (CBN) is link-only and flags policy rate ≠ market/lending rate', () => {
    const ir = getDataset('interest-rates-cbn')
    expect(ir).toBeDefined()
    expect(ir!.kind).toBe('reference')
    expect(ir!.downloadable).toBe(false)
    expect(ir!.valueType).toBe('rate')
    expect(ir!.caveats.join(' ')).toMatch(/not the rate banks charge/i)
  })

  it('trade ships as downloadable merchandise (goods-only) series, cross-linked', () => {
    const exp = getDataset('trade-merchandise-exports-usd-annual')
    const imp = getDataset('trade-merchandise-imports-usd-annual')
    expect(exp?.kind).toBe('series')
    expect(exp?.downloadable).toBe(true)
    expect(exp?.valueType).toBe('nominal')
    expect(exp!.observations.length).toBe(16)
    // The goods-vs-services hazard must be flagged, not glossed.
    expect(exp!.caveats.join(' ')).toMatch(/services are excluded/i)
    expect(exp!.relatedDatasetSlugs).toContain('trade-merchandise-imports-usd-annual')
    expect(imp!.relatedDatasetSlugs).toContain('trade-merchandise-exports-usd-annual')
  })

  it('employment (ILO-modelled) marks every value ESTIMATE, not official', () => {
    const emp = getDataset('unemployment-ilo-modelled-annual')
    expect(emp).toBeDefined()
    expect(emp!.downloadable).toBe(true)
    // Every observation is a model estimate — none presented as official/surveyed.
    expect(emp!.observations.every((o) => o.status === 'ESTIMATE')).toBe(true)
    expect(emp!.observations.some((o) => o.status === 'OFFICIAL')).toBe(false)
    // The 2023 NBS methodology break must be flagged.
    expect(emp!.caveats.join(' ')).toMatch(/methodology/i)
  })

  it('energy costs (NBS) is link-only and flags regime/subsidy + product mix', () => {
    const e = getDataset('energy-costs-nbs')
    expect(e).toBeDefined()
    expect(e!.kind).toBe('reference')
    expect(e!.downloadable).toBe(false)
    const caveats = e!.caveats.join(' ')
    expect(caveats).toMatch(/subsid/i)          // subsidy treatment hazard
    expect(caveats).toMatch(/different products/i) // PMS/diesel/kerosene/LPG not conflated
  })

  it('GDP demonstrates nominal≠real: nominal falls but real rises 2022→2024', () => {
    const nominal = getDataset('gdp-current-usd-annual')!
    const real = getDataset('gdp-constant-usd-annual')!
    const n = (p: string) => nominal.observations.find((o) => o.period === p)!.value!
    const r = (p: string) => real.observations.find((o) => o.period === p)!.value!
    expect(n('2024')).toBeLessThan(n('2022')) // nominal US$ collapses (float)
    expect(r('2024')).toBeGreaterThan(r('2022')) // real output grows
  })
})

describe('governance invariants', () => {
  const d = getDataset('inflation-consumer-prices-annual')!

  it('periods are unique and sorted ascending (no silent de-dup/reorder)', () => {
    const periods = d.observations.map((o) => o.period)
    expect(new Set(periods).size).toBe(periods.length)
    expect(periods).toEqual([...periods].sort())
  })

  it('every observation carries an explicit status', () => {
    for (const o of d.observations) {
      expect(['OFFICIAL', 'PROVISIONAL', 'REVISED', 'ESTIMATE', 'REPORTED']).toContain(o.status)
    }
  })

  it('the most recent year is not presented as official', () => {
    const latest = d.observations[d.observations.length - 1]
    // World Bank-compiled latest year → ESTIMATE/REPORTED, never OFFICIAL
    expect(latest.status).not.toBe('OFFICIAL')
  })

  it('rejects a series with duplicate periods', () => {
    const bad = {
      ...d,
      observations: [d.observations[0], d.observations[0]],
    }
    expect(DatasetSchema.safeParse(bad).success).toBe(false)
  })

  it('rejects an unsorted series', () => {
    const bad = { ...d, observations: [...d.observations].reverse() }
    expect(DatasetSchema.safeParse(bad).success).toBe(false)
  })

  it('allows null values but never implies interpolation', () => {
    const withGap = {
      ...d,
      observations: [
        { period: '2000', value: null, status: 'REPORTED' as const },
        { period: '2001', value: 5, status: 'REPORTED' as const },
      ],
    }
    const parsed = DatasetSchema.safeParse(withGap)
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data.observations[0].value).toBeNull()
  })
})

describe('serialisation', () => {
  const d = getDataset('inflation-consumer-prices-annual')!

  it('CSV carries provenance header and leaves gaps blank', () => {
    const csv = toCSV({
      ...d,
      observations: [{ period: '1999', value: null, status: 'REPORTED' }],
    })
    expect(csv).toContain('# Source:')
    expect(csv).toContain(d.source.attribution)
    expect(csv).toContain('period,value,status,note')
    // null → empty value cell, not 0
    expect(csv).toMatch(/\n1999,,REPORTED,/)
  })

  it('JSON round-trips to a valid dataset', () => {
    const parsed = DatasetSchema.safeParse(JSON.parse(toJSON(d)))
    expect(parsed.success).toBe(true)
  })
})
