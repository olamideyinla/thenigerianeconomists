import { describe, it, expect } from 'vitest'
import { runEditorialQa, qaSummary, type QaReference } from '../lib/editorial-qa'

const NOW = new Date('2026-06-01T00:00:00Z')
const noRefs: QaReference[] = []

function cats(mdx: string, extra: Partial<Parameters<typeof runEditorialQa>[0]> = {}) {
  return runEditorialQa({ contentMdx: mdx, references: noRefs, now: NOW, ...extra }).map((f) => f.category)
}

describe('unsourced quantitative claims', () => {
  it('flags a statistic with no nearby citation', () => {
    const f = cats('Headline inflation hit 33.2% last year, the highest in decades.')
    expect(f).toContain('unsourced-figure')
  })
  it('does not flag when a citation is in the same sentence', () => {
    const f = cats('Headline inflation hit 33.2% last year {{1}}.')
    expect(f).not.toContain('unsourced-figure')
  })
  it('does not fabricate findings for prose with no figures', () => {
    expect(cats('The committee weighed competing arguments about the policy stance.')).toEqual([])
  })
})

describe('references', () => {
  it('flags a reference with no URL or publication (info)', () => {
    const findings = runEditorialQa({
      contentMdx: 'See the analysis {{1}}.',
      references: [{ indexNumber: 1, author: 'A', year: '2025', title: 'Working paper' }],
      now: NOW,
    })
    expect(findings.some((f) => f.category === 'citation' && f.severity === 'info')).toBe(true)
  })
  it('flags a future cited year', () => {
    const findings = runEditorialQa({
      contentMdx: 'Per the note {{1}}.',
      references: [{ indexNumber: 1, author: 'A', year: '2030', title: 'T', url: 'https://x' }],
      now: NOW,
    })
    expect(findings.some((f) => f.category === 'date' && /future year/.test(f.message))).toBe(true)
  })
})

describe('units, dates, percentages', () => {
  it('flags mixed naira and dollars', () => {
    expect(cats('Revenue was ₦2tn {{1}} while debt service cost $4bn {{2}}.')).toContain('units')
  })
  it('blocks a future publication date', () => {
    const findings = runEditorialQa({
      contentMdx: 'x', references: noRefs, now: NOW,
      publishedAt: new Date('2027-01-01T00:00:00Z'),
    })
    expect(findings.some((f) => f.severity === 'block' && f.category === 'date')).toBe(true)
  })
  it('flags a percentage-change claim for reproducibility', () => {
    expect(cats('Output rose 12% over the period {{1}}.')).toContain('percentage')
  })
})

describe('inflation basis (nominal vs real)', () => {
  it('flags naira compared across years with no basis stated', () => {
    expect(cats('Revenue was ₦2tn in 2015 and ₦5tn in 2023 {{1}}.')).toContain('inflation-basis')
  })
  it('does not flag when the basis is explicit', () => {
    expect(cats('In real terms, revenue was ₦2tn in 2015 and ₦5tn in 2023 {{1}}.')).not.toContain('inflation-basis')
  })
})

describe('forecasts and policy references', () => {
  it('flags an unlabelled forecast stated with a figure', () => {
    expect(cats('GDP will reach ₦300tn by 2028 on current trends.')).toContain('forecast')
  })
  it('flags a policy reference without a citation', () => {
    expect(cats('The MPC held the benchmark rate at its last meeting.')).toContain('policy-reference')
  })
  it('does not flag a policy reference that carries a citation', () => {
    expect(cats('The MPC held the benchmark rate at its last meeting {{1}}.')).not.toContain('policy-reference')
  })
})

describe('ordering, summary and purity', () => {
  it('sorts block before review before info', () => {
    const findings = runEditorialQa({
      contentMdx: 'Inflation hit 33.2% and the MPC will reach a 20% rate by 2028.',
      references: [{ indexNumber: 1, author: 'A', year: '2030', title: 'T' }],
      now: NOW,
      publishedAt: new Date('2027-01-01T00:00:00Z'),
    })
    const sev = findings.map((f) => f.severity)
    const firstInfo = sev.indexOf('info')
    const lastReview = sev.lastIndexOf('review')
    expect(findings[0].severity).toBe('block')
    if (firstInfo !== -1 && lastReview !== -1) expect(lastReview).toBeLessThan(firstInfo)
  })
  it('qaSummary counts by severity', () => {
    const findings = runEditorialQa({ contentMdx: 'Inflation hit 33.2% last year.', references: noRefs, now: NOW })
    const s = qaSummary(findings)
    expect(s.review).toBeGreaterThanOrEqual(1)
    expect(s.block).toBe(0)
  })
  it('never mutates its input', () => {
    const mdx = 'Inflation hit 33.2%.'
    const input = { contentMdx: mdx, references: noRefs, now: NOW }
    runEditorialQa(input)
    expect(input.contentMdx).toBe(mdx)
  })
})
