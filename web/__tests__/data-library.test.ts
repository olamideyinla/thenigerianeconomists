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
