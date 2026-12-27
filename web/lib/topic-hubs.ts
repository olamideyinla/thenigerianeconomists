// ═══════════════════════════════════════════════════════════════════
// Topic-hub editorial config (keyed by the Phase-B consolidated slugs).
//
// Supplies the three things the schema has no field for: an editorial
// introduction, related-topic links, and a curated list of official
// primary-data sources.
//
// RULES:
//  • Introductions are editorial framing only — NO statistics — and must
//    be reviewed by an editor. DB `Topic.description`, if set, overrides.
//  • Primary-data entries link to official source homepages/portals. We
//    link to sources; we never transcribe or infer figures. URLs are
//    re-verified during editorial QA.
//  • `related` lists candidate neighbours; the page only renders those
//    that currently have published articles, so no link points at a thin
//    page.
// ═══════════════════════════════════════════════════════════════════

/** The flagship aggregator hub. It has no directly-assigned articles; its
 *  page curates foundational + latest analysis from across the publication. */
export const FLAGSHIP_SLUG = 'nigerias-economy'

export interface PrimarySource {
  label: string
  url: string
}

export interface TopicHub {
  intro?: string
  related?: string[]
  primaryData?: PrimarySource[]
  foundationalSlug?: string
}

const CBN: PrimarySource = { label: 'Central Bank of Nigeria', url: 'https://www.cbn.gov.ng' }
const NBS: PrimarySource = { label: 'National Bureau of Statistics', url: 'https://www.nigerianstat.gov.ng' }
const DMO: PrimarySource = { label: 'Debt Management Office', url: 'https://www.dmo.gov.ng' }
const BUDGET: PrimarySource = { label: 'Budget Office of the Federation', url: 'https://www.budgetoffice.gov.ng' }
const FIRS: PrimarySource = { label: 'Federal Inland Revenue Service', url: 'https://www.firs.gov.ng' }
const NNPC: PrimarySource = { label: 'NNPC Ltd', url: 'https://www.nnpcgroup.com' }
const NEITI: PrimarySource = { label: 'NEITI', url: 'https://www.neiti.gov.ng' }
const FMDQ: PrimarySource = { label: 'FMDQ Securities Exchange', url: 'https://fmdqgroup.com' }
const NGX: PrimarySource = { label: 'Nigerian Exchange (NGX)', url: 'https://ngxgroup.com' }
const NDIC: PrimarySource = { label: 'NDIC', url: 'https://ndic.gov.ng' }
const AFCFTA: PrimarySource = { label: 'AfCFTA Secretariat', url: 'https://au-afcfta.org' }
const CUSTOMS: PrimarySource = { label: 'Nigeria Customs Service', url: 'https://www.customs.gov.ng' }
const WB_NG: PrimarySource = { label: 'World Bank — Nigeria', url: 'https://www.worldbank.org/en/country/nigeria' }
const NPHCDA: PrimarySource = { label: 'NPHCDA', url: 'https://nphcda.gov.ng' }

export const TOPIC_HUBS: Record<string, TopicHub> = {
  'nigerias-economy': {
    intro:
      'The whole picture — our running analysis of Nigeria’s economy across money, fiscal ' +
      'policy, prices, energy, labour and trade. Start with the foundational pieces below, ' +
      'then follow the thread into each area.',
    related: ['monetary-policy', 'fiscal-policy', 'inflation', 'energy-economics', 'development-economics'],
    primaryData: [CBN, NBS, DMO, BUDGET],
  },
  'monetary-policy': {
    intro:
      'How the Central Bank sets the price of money and manages the naira — interest-rate ' +
      'decisions, the foreign-exchange windows, system liquidity, and the distance between ' +
      'official data and the market traders actually see. Our coverage reads the primary ' +
      'record: MPC communiqués, NAFEM disclosures and dealer-level flow.',
    related: ['inflation', 'banking', 'fiscal-policy', 'energy-economics'],
    primaryData: [CBN, FMDQ, NBS],
  },
  'fiscal-policy': {
    intro:
      'Government spending, borrowing and the federation’s finances — federal and state ' +
      'budgets, FAAC allocations, debt sustainability and the fiscal space behind every ' +
      'policy choice.',
    related: ['monetary-policy', 'energy-economics', 'development-economics', 'taxation'],
    primaryData: [BUDGET, DMO, NBS],
  },
  inflation: {
    intro:
      'Why prices rise unevenly across Nigeria — headline versus core, food versus non-food, ' +
      'and the regional divergence that national averages hide.',
    related: ['monetary-policy', 'labour-economics', 'energy-economics'],
    primaryData: [NBS, CBN],
  },
  'energy-economics': {
    intro:
      'The economics of fuel and power — subsidy, cost-recovery pricing, and who actually ' +
      'bears the cost.',
    related: ['fiscal-policy', 'monetary-policy', 'inflation'],
    primaryData: [NNPC, NEITI, NBS],
  },
  'labour-economics': {
    intro:
      'Wages, work and the real value of pay — minimum-wage policy, informal employment and ' +
      'the gap between nominal and real incomes.',
    related: ['inflation', 'development-economics', 'fiscal-policy'],
    primaryData: [NBS, CBN],
  },
  banking: {
    intro:
      'Banks, capital and credit — recapitalisation, risk-weighted assets and the stability ' +
      'of the financial system.',
    related: ['monetary-policy', 'fiscal-policy'],
    primaryData: [CBN, NDIC, NGX],
  },
  trade: {
    intro:
      'Nigeria in the continental market — AfCFTA implementation, customs, non-tariff ' +
      'barriers, and the gap between signed agreements and cleared containers.',
    related: ['fiscal-policy', 'energy-economics', 'monetary-policy'],
    primaryData: [AFCFTA, CUSTOMS, NBS],
  },
  'development-economics': {
    intro:
      'Growth, poverty, human capital and service delivery — primary health, social ' +
      'protection and the subnational institutions where development is won or lost.',
    related: ['fiscal-policy', 'labour-economics', 'inflation'],
    primaryData: [NBS, NPHCDA, WB_NG],
  },
  taxation: {
    intro:
      'How Nigeria raises revenue — the design of taxes, compliance, and the fiscal base ' +
      'beneath public spending.',
    related: ['fiscal-policy', 'monetary-policy'],
    primaryData: [FIRS, BUDGET, NBS],
  },
  political: {
    intro:
      'Where politics and economics meet — the institutions, incentives and interests that ' +
      'shape policy choices.',
    related: ['fiscal-policy'],
    primaryData: [NBS],
  },
  behavioural: {
    intro:
      'How real decisions diverge from textbook rationality, and what that means for ' +
      'Nigerian economic policy.',
    related: ['labour-economics'],
    primaryData: [NBS],
  },
}

export function getTopicHub(slug: string): TopicHub | undefined {
  return TOPIC_HUBS[slug]
}
