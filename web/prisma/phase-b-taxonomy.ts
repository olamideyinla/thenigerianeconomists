/**
 * Phase B — topic taxonomy consolidation (data migration, idempotent).
 *
 * Renames/merges topics and re-files articles to the consolidated pillars.
 * It changes `Topic` rows and `Article.topicId` ONLY — it never touches
 * article slugs, text, authorship, or publication dates, and it never
 * invents content. Safe to re-run.
 *
 * Run:  DATABASE_URL=... tsx prisma/phase-b-taxonomy.ts
 *
 * Pair with the 301 redirects in next.config.ts (old topic slug → new).
 *
 * Consolidation map:
 *   fx          → monetary-policy            (rename)
 *   subsidy     → energy-economics           (rename)
 *   labour      → labour-economics           (rename; Inflation-kicker pieces split out)
 *   fiscal      → fiscal-policy              (rename empty shell into the pillar)
 *   subnation   → merged into fiscal-policy  (articles moved, source removed)
 *   health      → development-economics      (rename)
 *   welfare     → merged into development-economics (empty, source removed)
 *   (new)         inflation                  (split from labour by kicker)
 *   (new)         taxation                   (reserved stub)
 *   (new)         nigerias-economy           (flagship aggregator)
 *   banking / trade / political / behavioural  (kept; order updated)
 */

import { db } from '../lib/db'

interface TopicData { name: string; displayOrder: number }

async function renameTopic(oldSlug: string, newSlug: string, data: TopicData) {
  const existingNew = await db.topic.findUnique({ where: { slug: newSlug } })
  const old = await db.topic.findUnique({ where: { slug: oldSlug } })

  if (existingNew) {
    // New slug already present. If the old one also still exists, fold it in.
    if (old && old.id !== existingNew.id) {
      await db.article.updateMany({ where: { topicId: old.id }, data: { topicId: existingNew.id } })
      await db.topic.delete({ where: { id: old.id } })
    }
    await db.topic.update({ where: { slug: newSlug }, data })
    return
  }
  if (!old) {
    await db.topic.create({ data: { slug: newSlug, ...data } })
    return
  }
  await db.topic.update({ where: { id: old.id }, data: { slug: newSlug, ...data } })
}

async function mergeInto(sourceSlug: string, targetSlug: string) {
  const source = await db.topic.findUnique({ where: { slug: sourceSlug } })
  const target = await db.topic.findUnique({ where: { slug: targetSlug } })
  if (!source || !target || source.id === target.id) return
  await db.article.updateMany({ where: { topicId: source.id }, data: { topicId: target.id } })
  await db.topic.delete({ where: { id: source.id } })
}

async function ensureTopic(slug: string, data: TopicData) {
  await db.topic.upsert({ where: { slug }, update: { displayOrder: data.displayOrder }, create: { slug, ...data } })
}

async function main() {
  console.log('Phase B taxonomy migration — start')

  // 1 · Renames (articles follow their topic row)
  await renameTopic('fx', 'monetary-policy', { name: 'Monetary Policy & FX', displayOrder: 1 })
  await renameTopic('subsidy', 'energy-economics', { name: 'Energy Economics', displayOrder: 4 })
  await renameTopic('labour', 'labour-economics', { name: 'Labour Economics', displayOrder: 5 })
  await renameTopic('fiscal', 'fiscal-policy', { name: 'Fiscal Policy & Public Finance', displayOrder: 2 })
  await renameTopic('health', 'development-economics', { name: 'Development Economics', displayOrder: 8 })

  // 2 · Merges (move articles into the surviving pillar, remove empty source)
  await mergeInto('subnation', 'fiscal-policy')
  await mergeInto('welfare', 'development-economics')

  // 3 · Split: Inflation out of Labour Economics (by article kicker)
  await ensureTopic('inflation', { name: 'Inflation', displayOrder: 3 })
  const labour = await db.topic.findUnique({ where: { slug: 'labour-economics' } })
  const inflation = await db.topic.findUnique({ where: { slug: 'inflation' } })
  if (labour && inflation) {
    const moved = await db.article.updateMany({
      where: { topicId: labour.id, kicker: { contains: 'Inflation', mode: 'insensitive' } },
      data: { topicId: inflation.id },
    })
    console.log(`  split: moved ${moved.count} inflation piece(s) out of labour-economics`)
  }

  // 4 · New reserved stub + flagship (no articles invented)
  await ensureTopic('taxation', { name: 'Taxation', displayOrder: 9 })
  await ensureTopic('nigerias-economy', { name: "Nigeria's Economy", displayOrder: 0 })

  // 5 · Normalise ordering of the kept hubs
  await db.topic.updateMany({ where: { slug: 'banking' }, data: { displayOrder: 6 } })
  await db.topic.updateMany({ where: { slug: 'trade' }, data: { displayOrder: 7 } })
  await db.topic.updateMany({ where: { slug: 'political' }, data: { displayOrder: 10 } })
  await db.topic.updateMany({ where: { slug: 'behavioural' }, data: { displayOrder: 11 } })

  // Report final state
  const topics = await db.topic.findMany({
    orderBy: { displayOrder: 'asc' },
    select: { slug: true, name: true, displayOrder: true, _count: { select: { articles: true } } },
  })
  console.log('Final taxonomy:')
  for (const t of topics) {
    console.log(`  [${t.displayOrder}] ${t.slug} — "${t.name}" (${t._count.articles} articles)`)
  }
  console.log('Phase B taxonomy migration — done')
  process.exit(0)
}

main().catch((e) => {
  console.error('Phase B migration failed:', e)
  process.exit(1)
})
