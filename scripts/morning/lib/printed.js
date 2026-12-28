// Batch 31D - nothing may appear twice in one post. Two data records that tell the same fact carry the same "topic".
// keysOf: ids -> the set of those ids and their topics. printedBlocks: what each printed block shows. sharedKeys: the lint rule.
// doubledPrices (Batch 31F): the same crop priced twice in one post.
import { CROPS } from '../../../src/content/crops.js'
const BANKS = ['moneyFacts', 'schemes', 'events', 'cropStage', 'gyaanFarm', 'savingTips', 'pests', 'kahawat']

export function keysOf(ids, data) {
  const want = new Set(ids)
  const keys = new Set(want)
  for (const bank of BANKS) for (const it of data?.[bank] || []) if (it.topic && want.has(it.id)) keys.add(it.topic)
  return keys
}

// opts: compose()'s final options, so a block dropped for length is not counted
export function printedBlocks(model, opts, data) {
  const s = model.second
  const blocks = [
    ['theme', ((model.lead.type === 'theme' ? model.theme?.shown : model.lead.items) || []).map((i) => i.id)],
    ['reminders', (model.reminders || []).slice(0, opts.reminders).map((r) => r.id)],
    ['mela', opts.mela !== false ? model.mela?.ids || [] : []],
    ['second', opts.second && s?.lines.length ? s.shown.map((i) => i.id) : []], // the crop-stage kind has no lines of its own
    ['crop-stage', opts.cropLine && model.cropLine ? [model.cropLine.id] : []],
  ]
  return blocks.map(([name, ids]) => ({ name, keys: [...keysOf(ids, data)] }))
}

export function sharedKeys(blocks = []) {
  const seen = new Map(), bad = []
  for (const b of blocks) {
    for (const k of new Set(b.keys)) {
      if (seen.has(k)) bad.push(`printed twice: ${k} (${seen.get(k)} and ${b.name})`)
      else seen.set(k, b.name)
    }
  }
  return bad
}

// "<crop> ₹p", "<crop>: ₹p" or "<crop> ... ₹old ... ₹new" (the mandi-move line) -> the "<crop> ₹price" entries that appear twice
export function doubledPrices(text) {
  const seen = new Set(), bad = []
  for (const { hi } of CROPS) {
    for (const m of String(text).matchAll(new RegExp(`${hi}(?::)? ₹([\\d,]+)|${hi} [^\\n₹·]*₹[\\d,]+[^\\n₹·]*₹([\\d,]+)`, 'g'))) {
      const key = `${hi} ₹${m[1] || m[2]}`
      if (seen.has(key)) bad.push(key)
      seen.add(key)
    }
  }
  return bad
}
