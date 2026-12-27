import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/seo'

const BASE = siteUrl()

// Private / non-content areas, disallowed for every agent.
const DISALLOW = ['/admin/', '/api/', '/account/']

// AI and answer-engine crawlers we explicitly welcome. This is an editorial
// decision to be discoverable and citable in AI search; it does not imply any
// of these systems endorse the publication. Naming them makes the policy
// unambiguous and guards against an accidental blanket AI block later.
const AI_AGENTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',   // OpenAI / ChatGPT search
  'ClaudeBot', 'Claude-Web', 'anthropic-ai',   // Anthropic / Claude
  'PerplexityBot', 'Perplexity-User',          // Perplexity
  'Google-Extended',                           // Google AI (Gemini / AI Overviews grounding)
  'Applebot-Extended',                         // Apple Intelligence
  'CCBot',                                     // Common Crawl (feeds many LLMs)
  'Bingbot',                                   // Bing / Microsoft Copilot
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: DISALLOW },
      { userAgent: AI_AGENTS, allow: '/', disallow: DISALLOW },
    ],
    sitemap: [`${BASE}/sitemap.xml`, `${BASE}/news-sitemap.xml`],
    host: BASE,
  }
}
