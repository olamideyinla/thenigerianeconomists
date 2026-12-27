# The Nigerian Economists — Editorial QA Standard

**Purpose:** improve the accuracy, transparency and reliability of published analysis.
**Prepared:** 27 December 2026
**Status:** Standard + a safe automated pre-publication check (`lib/editorial-qa.ts`) wired into the admin editor.

> **Principles.** The automated checks **assist** editors; they do not replace judgement. They **flag** claims for human review — they never rewrite an author's argument, never invent a citation, and never silently modify a published article. Blocking is reserved for objective, mechanical problems (broken citation references, missing required fields). Everything judgemental is **advisory**.

---

## 1 · What the system does (and does not do)

| Does | Does not |
|---|---|
| Flags quantitative claims that appear to lack a citation | Decide whether a claim is *true* |
| Flags likely forecasts/projections for an explicit label | Rewrite or soften the author's wording |
| Flags naira-over-time comparisons missing a nominal/real note | Invent or attach a citation |
| Flags references with no URL/source to verify | Modify a published article |
| Blocks publish on broken `{{N}}` references & missing fields | Block publish on judgement calls (those are advisory) |

**Severity levels**
- **`block`** — objective defects that must be fixed before publishing (broken citation index, uncited reference, missing headline/slug/author/topic, future publication date). Enforced in `validateArticle`.
- **`review`** — a heuristic flag that a human editor must look at (possible unsourced statistic, unlabelled forecast, nominal/real ambiguity, policy claim needing a primary source). Advisory; does **not** block.
- **`info`** — a reminder to confirm (percentage-change reproducibility, mixed currencies, reference without URL). Advisory.

---

## 2 · Pre-publication checklist (editor-facing)

Before clicking **Publish**, the editor confirms:

1. **Every quantitative claim has a source.** Each statistic, currency amount, percentage or dated figure is backed by a `{{N}}` citation to a reference, or is explicitly the author's own calculation (labelled as such). *(Auto-flag: `review`.)*
2. **Sources are accurately represented.** Each citation actually supports the claim; the reference resolves to a locatable document (URL or full publication). *(Auto-flag: broken index = `block`; no URL/pub = `info`.)*
3. **Units are consistent.** Currency (₦ vs US$), scale (bn/tn/m), and basis are explicit; conversions state the rate and date. *(Auto-flag: mixed ₦/$ = `info`.)*
4. **Dates are verified.** Publication date is correct and not in the future; cited years are plausible. *(Auto-flag: future publish date = `block`; future cited year = `info`.)*
5. **Calculations are reproducible.** Percentage changes, growth rates and derived figures state their base and endpoints so a reader can recompute them. *(Auto-flag: `info`.)*
6. **Currency conversions** state the rate and as-of date, and the figures being converted are unambiguous (official vs parallel). *(Covered by units check.)*
7. **Percentage changes** distinguish percentage points from percent, and name the period. *(Auto-flag: `info`.)*
8. **Inflation adjustments** are explicit: naira values compared across years are labelled **nominal** or **real**. *(Auto-flag: `review`.)*
9. **Forecasts are labelled** as forecasts/projections/estimates — never stated as established fact. *(Auto-flag: `review`.)*
10. **Policy references** cite the primary document (MPC communiqué, gazette, circular, Act, budget) where a specific policy claim is made. *(Auto-flag: `review`.)*
11. **Opinions are distinguishable from established facts.** Normative/argumentative passages read as the author's view, not as settled fact. *(Editor judgement; light `info` hint.)*
12. **Author attribution** is correct and the COI disclosure is current.
13. **Corrections can be documented.** Any post-publication change goes through the corrections workflow (below), never a silent edit.

---

## 3 · Audit scope (the ten areas)

Economic statistics · source citations · publication dates · author attribution · economic calculations · currency conversions · percentage changes · inflation adjustments · forecast assumptions · policy references.

Each maps to one or more checklist items in §2 and to a category emitted by `lib/editorial-qa.ts` (`unsourced-figure`, `citation`, `units`, `date`, `calculation`, `percentage`, `inflation-basis`, `forecast`, `policy-reference`, `opinion`).

---

## 4 · Corrections workflow (no silent edits)

Published articles are **never** silently modified. Material changes are recorded via the `Correction` model (severity: `TYPO` · `CLARIFICATION` · `FACTUAL` · `SIGNIFICANT`), issued by a named editor with a timestamp, and surfaced in the public corrections log. `SIGNIFICANT`/`FACTUAL` corrections should also be noted on the article. Retractions set the article status to `RETRACTED` with a retraction note, rather than deletion.

---

## 5 · How the automated check works

`runEditorialQa({ headline, deck, excerpt, contentMdx, publishedAt, references })` (in `lib/editorial-qa.ts`) is a **pure, read-only** function. It scans prose (skipping imports, directives, tables, code and `<Figure>` lines), applies the heuristics above, and returns `QaFinding[]` — each with a `category`, `severity`, a human message, and the offending `context` excerpt. It makes **no** network calls, reads **no** external data, and **mutates nothing**.

It is invoked by `validateArticle` in the admin editor: `block` findings join the publish-blocking errors; `review`/`info` findings are shown as a non-blocking **"Flagged for editorial review"** panel. The editor decides.

**Deliberate limits.** The heuristics are conservative and will produce false positives (e.g. a number that is genuinely the author's own analysis). That is by design: the cost of a spurious flag is one editor glance; the cost of a missed unsourced statistic is a credibility hit. The system never resolves a flag on its own.

---

## 6 · What is intentionally *not* automated

Truth of a claim, soundness of an economic argument, whether a source genuinely supports a sentence, and opinion-vs-fact boundaries are **editorial judgements**. The tool surfaces candidates; a human editor adjudicates. No check may edit content or fabricate a citation to clear itself.
