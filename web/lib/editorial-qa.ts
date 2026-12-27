// ═══════════════════════════════════════════════════════════════════
// Editorial QA — safe, read-only pre-publication checks.
//
// Pure function: no network, no DB, no mutation. It scans an article's prose
// and references and returns advisory findings for a human editor. It NEVER
// rewrites the author's argument, invents a citation, or modifies content.
//
// See docs/EDITORIAL_QA_STANDARD.md.
// ═══════════════════════════════════════════════════════════════════

export type QaSeverity = 'block' | 'review' | 'info'

export type QaCategory =
  | 'unsourced-figure'
  | 'citation'
  | 'units'
  | 'date'
  | 'percentage'
  | 'inflation-basis'
  | 'forecast'
  | 'policy-reference'
  | 'opinion'

export interface QaFinding {
  category: QaCategory
  severity: QaSeverity
  message: string
  context?: string
}

export interface QaReference {
  indexNumber: number
  author: string
  year: string
  title: string
  publication?: string | null
  url?: string | null
}

export interface QaInput {
  headline?: string | null
  deck?: string | null
  excerpt?: string | null
  contentMdx: string
  publishedAt?: Date | null
  references: QaReference[]
  now?: Date
}

// ─── Prose extraction ──────────────────────────────────────────────
// Keep only readable prose lines; drop imports/exports, headings kept,
// directives, tables, code fences, blockquently-safe markup and <Figure/>.

function proseLines(mdx: string): string[] {
  const out: string[] = []
  let inFence = false
  for (const raw of mdx.split('\n')) {
    const t = raw.trim()
    if (t.startsWith('```')) { inFence = !inFence; continue }
    if (inFence) continue
    if (!t) continue
    if (
      t.startsWith('import ') || t.startsWith('export ') ||
      t.startsWith(':::') || t.startsWith('::') ||
      t.startsWith('|') || t.startsWith('<') || t.startsWith('---')
    ) continue
    out.push(t)
  }
  return out
}

/** Split a line into sentence-ish units so a citation is judged "nearby". */
function sentences(line: string): string[] {
  return line.split(/(?<=[.!?])\s+/).filter(Boolean)
}

function clip(s: string, n = 120): string {
  const c = s.replace(/\s+/g, ' ').trim()
  return c.length > n ? `${c.slice(0, n - 1)}…` : c
}

// ─── Pattern library ───────────────────────────────────────────────

const HAS_CITATION = /\{\{\d+\}\}/
// A quantitative token: percentage, naira/USD amount, or scaled number.
const QUANT =
  /(\d+(?:\.\d+)?\s?%)|([₦$]\s?\d)|(\b\d+(?:\.\d+)?\s?(?:per cent|percent|bn|tn|trn|billion|trillion|million|m\b|k\b))/i
const PERCENT_CHANGE =
  /\b(rose|fell|increased|decreased|grew|declined|up|down|jumped|dropped|surged)\b[^.]{0,40}?\d+(?:\.\d+)?\s?(?:%|per cent|percent|percentage points?|bps|basis points?)/i
const FORECAST =
  /\b(forecast|proje?ct(?:ed|ion)?|expected to|we (?:estimate|project|expect)|our (?:estimate|projection|forecast)|is likely to|will (?:reach|rise|fall|grow|hit)|outlook|by 20[2-9]\d)\b/i
const REAL_NOMINAL = /\b(real terms?|inflation[- ]adjusted|constant (?:price|naira|dollar)|nominal)\b/i
const YEAR = /\b(20[0-3]\d|19\d\d)\b/g
const POLICY =
  /\b(MPC|monetary policy committee|CBN circular|communiqu|gazette|\bAct\b|FAAC|appropriation (?:act|bill)|budget framework|MTEF|NAFEM)\b/i
const OPINION = /\b(clearly|obviously|undoubtedly|everyone knows|without question|it is obvious)\b/i

// ─── Checks ────────────────────────────────────────────────────────

export function runEditorialQa(input: QaInput): QaFinding[] {
  const findings: QaFinding[] = []
  const now = input.now ?? new Date()
  const lines = proseLines(input.contentMdx)
  const text = lines.join(' ')

  // 1 · Quantitative claim without a nearby citation (per sentence).
  for (const line of lines) {
    for (const s of sentences(line)) {
      if (QUANT.test(s) && !HAS_CITATION.test(s)) {
        findings.push({
          category: 'unsourced-figure',
          severity: 'review',
          message: 'Quantitative claim may lack a citation. Confirm it has a source or is labelled as the author’s own calculation.',
          context: clip(s),
        })
      }
    }
  }

  // 2 · References that cannot be located (no URL and no publication).
  for (const r of input.references) {
    if (!r.url && !r.publication) {
      findings.push({
        category: 'citation',
        severity: 'info',
        message: `Reference ${r.indexNumber} ("${clip(r.title, 60)}") has no URL or publication — add one so it can be located.`,
      })
    }
    const refYear = parseInt(r.year, 10)
    if (Number.isFinite(refYear) && refYear > now.getFullYear()) {
      findings.push({
        category: 'date',
        severity: 'info',
        message: `Reference ${r.indexNumber} cites a future year (${r.year}) — verify.`,
      })
    }
  }

  // 3 · Mixed currencies without an explicit basis.
  if (/₦|\bNGN\b|\bnaira\b/i.test(text) && /\$|\bUSD\b|\bdollar/i.test(text)) {
    findings.push({
      category: 'units',
      severity: 'info',
      message: 'Article mixes naira and US dollars. Ensure each figure’s currency, scale and (for conversions) the rate and as-of date are explicit.',
    })
  }

  // 4 · Publication date in the future (blocks — objective).
  if (input.publishedAt && input.publishedAt.getTime() > now.getTime()) {
    findings.push({
      category: 'date',
      severity: 'block',
      message: 'Publication date is in the future. Set a past/present date or use scheduling.',
    })
  }

  // 5 · Percentage-change claims — reproducibility reminder.
  for (const line of lines) {
    for (const s of sentences(line)) {
      if (PERCENT_CHANGE.test(s)) {
        findings.push({
          category: 'percentage',
          severity: 'info',
          message: 'Percentage/point change — state the base, endpoints and period so a reader can reproduce it, and distinguish % from percentage points.',
          context: clip(s),
        })
      }
    }
  }

  // 6 · Naira values across multiple years without a nominal/real note.
  const yearsInText = new Set((text.match(YEAR) ?? []))
  const mentionsNairaValue = /[₦]\s?\d|\b\d+(?:\.\d+)?\s?(?:bn|tn|trn|billion|trillion)\b/i.test(text)
  if (mentionsNairaValue && yearsInText.size >= 2 && !REAL_NOMINAL.test(text)) {
    findings.push({
      category: 'inflation-basis',
      severity: 'review',
      message: 'Naira values appear to be compared across years without stating whether they are nominal or real (inflation-adjusted). Make the basis explicit.',
    })
  }

  // 7 · Forecast / projection language near figures — must be labelled.
  for (const line of lines) {
    for (const s of sentences(line)) {
      if (FORECAST.test(s) && QUANT.test(s)) {
        findings.push({
          category: 'forecast',
          severity: 'review',
          message: 'Possible forecast/projection stated with a figure. Ensure it is explicitly labelled as an estimate/forecast, not presented as established fact.',
          context: clip(s),
        })
      }
    }
  }

  // 8 · Policy claim without a nearby citation to the primary document.
  for (const line of lines) {
    for (const s of sentences(line)) {
      if (POLICY.test(s) && !HAS_CITATION.test(s)) {
        findings.push({
          category: 'policy-reference',
          severity: 'review',
          message: 'Reference to a specific policy/institution without a citation. Cite the primary document (communiqué, circular, gazette, Act, budget).',
          context: clip(s),
        })
      }
    }
  }

  // 9 · Opinion marker presented as fact (light hint).
  for (const line of lines) {
    for (const s of sentences(line)) {
      if (OPINION.test(s)) {
        findings.push({
          category: 'opinion',
          severity: 'info',
          message: 'Assertive/opinion phrasing — ensure the claim is distinguishable from an established fact (or attribute it).',
          context: clip(s),
        })
        break // one hint per line is enough
      }
    }
  }

  // Stable ordering: block → review → info, preserving discovery order within.
  const rank: Record<QaSeverity, number> = { block: 0, review: 1, info: 2 }
  return findings.sort((a, b) => rank[a.severity] - rank[b.severity])
}

export function qaSummary(findings: QaFinding[]) {
  return {
    block: findings.filter((f) => f.severity === 'block').length,
    review: findings.filter((f) => f.severity === 'review').length,
    info: findings.filter((f) => f.severity === 'info').length,
  }
}
