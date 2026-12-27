// ═══════════════════════════════════════════════════════════════════
// Topic-hub editorial config (Phase A — no taxonomy change).
//
// Keyed by the CURRENT topic slugs. Supplies the three things the schema
// has no field for: an editorial introduction, related-topic links, and a
// curated list of official primary-data sources.
//
// RULES:
//  • Introductions are editorial framing only — they contain NO statistics
//    and must be reviewed by an editor. The DB `Topic.description`, if set,
//    overrides the intro here.
//  • Primary-data entries link to official source homepages/portals. We link
//    to sources; we never transcribe or infer figures. URLs should be
//    re-verified during editorial QA.
//  • `related` lists candidate neighbours; the page only renders those that
//    currently have published articles, so no link points at a thin page.
// ═══════════════════════════════════════════════════════════════════

export interface PrimarySource {
  label: string
  url: string
}

export interface TopicHub {
  /** Editorial framing — no statistics. DB description overrides this. */
  intro?: string
  /** Candidate related topic slugs (filtered to non-empty at render). */
  related?: string[]
  /** Official primary-data sources (links only — never figures). */
  primaryData?: PrimarySource[]
  /** Optional explicit foundational article slug (else computed by signals). */
  foundationalSlug?: string
}

const CBN: PrimarySource = { label: 'Central Bank of Nigeria', url: 'https://www.cbn.gov.ng' }
const NBS: PrimarySource = { label: 'National Bureau of Statistics', url: 'https://www.nigerianstat.gov.ng' }
const DMO: PrimarySource = { label: 'Debt Management Office', url: 'https://www.dmo.gov.ng' }
const BUDGET: PrimarySource = { label: 'Budget Office of the Federation', url: 'https://www.budgetoffice.gov.ng' }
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
  fx: {
    intro:
      'How the Central Bank sets the price of money and manages the naira — ' +
      'interest-rate decisions, the foreign-exchange windows, system liquidity, and the ' +
      'distance between official data and the market traders actually see. Our coverage ' +
      'reads the primary record: MPC communiqués, NAFEM disclosures and dealer-level flow.',
    related: ['banking', 'subsidy', 'labour', 'fiscal'],
    primaryData: [CBN, FMDQ, NBS],
  },
  fiscal: {
    intro:
      'Government spending, borrowing and the shape of the federal budget — the choices ' +
      'behind deficits, debt and the fiscal space every other policy depends on.',
    related: ['subnation', 'subsidy', 'banking'],
    primaryData: [BUDGET, DMO, NBS],
  },
  subnation: {
    intro:
      'The economics of Nigeria’s states and the federation account — FAAC allocations, ' +
      'internally generated revenue, and the solvency of subnational governments.',
    related: ['fiscal', 'health', 'subsidy'],
    primaryData: [NBS, DMO, BUDGET],
  },
  subsidy: {
    intro:
      'The economics of fuel and power — subsidy, cost-recovery pricing, and who actually ' +
      'bears the cost.',
    related: ['fx', 'fiscal', 'labour'],
    primaryData: [NNPC, NEITI, NBS],
  },
  banking: {
    intro:
      'Banks, capital and credit — recapitalisation, risk-weighted assets and the ' +
      'stability of the financial system.',
    related: ['fx', 'fiscal'],
    primaryData: [CBN, NDIC, NGX],
  },
  labour: {
    intro:
      'Prices and pay — how inflation is measured and diverges across the country, and ' +
      'what it does to the real value of wages and the minimum wage.',
    related: ['fx', 'health', 'subsidy'],
    primaryData: [NBS, CBN],
  },
  welfare: {
    intro:
      'Social protection, poverty and the distributional consequences of economic policy.',
    related: ['health', 'labour', 'subnation'],
    primaryData: [NBS, WB_NG],
  },
  health: {
    intro:
      'The economics of health systems — financing, primary-care delivery and the ' +
      'institutions where health outcomes are decided.',
    related: ['welfare', 'labour', 'subnation'],
    primaryData: [NBS, NPHCDA, WB_NG],
  },
  behavioural: {
    intro:
      'How real decisions diverge from textbook rationality, and what that means for ' +
      'Nigerian economic policy.',
    related: ['labour', 'welfare'],
    primaryData: [NBS],
  },
  trade: {
    intro:
      'Nigeria in the continental market — AfCFTA implementation, customs, non-tariff ' +
      'barriers, and the gap between signed agreements and cleared containers.',
    related: ['fx', 'subsidy', 'fiscal'],
    primaryData: [AFCFTA, CUSTOMS, NBS],
  },
  political: {
    intro:
      'Where politics and economics meet — the institutions, incentives and interests ' +
      'that shape policy choices.',
    related: ['fiscal', 'subnation'],
    primaryData: [NBS],
  },
}

export function getTopicHub(slug: string): TopicHub | undefined {
  return TOPIC_HUBS[slug]
}
