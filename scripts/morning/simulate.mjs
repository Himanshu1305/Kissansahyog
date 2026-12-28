// Batch 31F - 34 posts (29 Dec 2026 to 31 Jan 2027) from the real generator and the real data files, fully offline, and the 7 quality
// numbers. Weather cycles through the six rain fixtures plus "about 1 mm" and "about 6 mm"; mandi rows and listings are invented here.
// node scripts/morning/simulate.mjs [--save before|after]   (--save keeps the numbers and rewrites docs/review/batch31f/SIMULATION.md)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { generate, loadData } from './lib/generate.js'
import { addDays, daysBetween } from './lib/ist.js'
import { DISTRICTS } from './lib/districts.js'
import { BOX } from './lib/mandi.js'
import { loadFixture, rainFixtureNames } from './fixtures.js'
import { S, fmt } from './strings.hi.js'

export const FROM = '2026-12-29'
export const DAYS = 34
const EPOCH = '2026-12-01'
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

// ---- weather: [{ name, days: [3 x {tmin, tmax, rainMm, rainProb, code, windMax}], cloud, rh }]
export async function weatherCases() {
  const out = []
  for (const name of rainFixtureNames().sort()) {
    const w = await loadFixture(name.slice(0, 7)).weatherLoader()
    out.push({ name, days: w.days.slice(0, 3), cloud: 20, rh: 55 })
  }
  const dry = { tmin: 11, tmax: 26, rainMm: 0, rainProb: 0, code: 1, windMax: 8 }
  // "about 1 mm" is the real 27 Dec case: Sagar about 1 mm while another district's forecast is already "light rain"
  for (const [name, mm, districtMm] of [['light-rain-1mm', 1, 3], ['rain-6mm', 6, 6]]) out.push({ name, districtMm, days: [{ ...dry, rainMm: mm, rainProb: 70, code: 61 }, dry, dry], cloud: 60, rh: 70 })
  return out
}

// ---- mandi: how many markets report each crop; every 6th day is thin, every 9th day has no rows at all
const CROP_ROWS = [['Wheat', 2600, 30], ['Gram', 6700, 15], ['Mustard', 7300, 13], ['Lentil', 6800, 8], ['Soyabean', 5400, 10], ['Maize', 2200, 6]]
export function mandiTable(upTo, back = 40) {
  const rows = []
  for (let i = back; i >= 0; i--) {
    const d = addDays(upTo, -i), n = daysBetween(EPOCH, d) + 400
    if (n % 9 === 4) continue
    const thin = n % 6 === 2
    for (const [crop, base, markets] of CROP_ROWS) {
      const count = !thin ? markets : crop === 'Wheat' && n % 12 !== 2 ? markets : Math.min(markets, 4)
      for (let m = 0; m < count; m++) rows.push({ commodity_en: crop, market: `Market ${String(m).padStart(2, '0')} APMC`, district: 'Sagar', price_date: d, modal_price: base + m * 3 + ((n * n * 7 + n * 3) % 29) * 5 })
    }
  }
  return rows
}

const listing = (id, category) => ({ id, category, village_name: 'Sagar', status: 'active', is_available: true, is_test_data: false, admin_disabled_at: null, expires_at: '2027-03-01T00:00:00Z' })
export const LISTINGS = [listing('a', 'equipment'), listing('b', 'bhusa'), listing('c', 'equipment')]

export async function simulateDay(date, weather, { data = loadData(), rows = mandiTable(addDays(date, -1)), listings = LISTINGS, draft = false, env = {} } = {}) {
  const w = () => ({ provider: 'fixture', source: 'fixture', days: weather.days.map((d, i) => ({ ...d, date: addDays(date, i) })) })
  const loaders = {
    weather: async () => w(),
    mandi: async () => ({ rows, flag: 'fixture' }),
    districts: async () => DISTRICTS.map((d) => {
      const own = w()
      if (weather.districtMm && d.id !== 'Sagar') own.days[0].rainMm = weather.districtMm
      return { id: d.id, key: d.key, source: 'cache', weather: own, reason: '' }
    }),
    sky: async () => [-3, -2, -1, 0, 1, 2].map((n) => ({ date: addDays(date, n), ...weather.days[Math.max(0, n)], cloud: weather.cloud, rh: weather.rh })),
    sawaal: async () => [], listings: async () => listings, warnings: async () => null, yesterdayPoll: async () => null,
  }
  const res = await generate({ date, draft, data, loaders, nowIso: `${date}T00:30:00Z`, env })
  return { date, weather, rows, ...res }
}

export async function simulate({ from = FROM, days = DAYS, cases = null, ...opts } = {}) {
  const list = cases || await weatherCases()
  const data = opts.data || loadData()
  const out = []
  for (let i = 0; i < days; i++) out.push(await simulateDay(addDays(from, i), list[i % list.length], { ...opts, data }))
  return out
}

// ---- reading a post
const starts = (tpl) => tpl.split('{')[0]
const HEADINGS = [S.adviceHeading, S.leadTitle, S.cropLineHeading, ...Object.entries(S).filter(([k]) => /^theme[A-Z]/.test(k)).map(([, v]) => v)]
// furniture = greeting, date line, block headings, link line, teaser, poll lines
export function isFurniture(line) {
  return line === S.greeting || HEADINGS.includes(line) || line.startsWith(starts(S.dateLine)) || line.startsWith(starts(S.linkLine)) || line.startsWith(starts(S.teaser))
    || line.startsWith(starts(S.pollQuestion)) || line === S.pollBelow || line.startsWith(starts(S.pollYesterday)) || (line.startsWith(starts(S.boxHeader)) && !line.includes('₹'))
}
export const contentLines = (message) => message.split('\n').map((l) => l.trim()).filter((l) => l && !isFurniture(l))
export const mandiBlock = (message) => message.split('\n\n').find((b) => b.startsWith(starts(S.boxHeader))) || ''

export function fillerIn(message, data) {
  const calm = data.weatherAdvice.find((r) => r.id === 'calm').risk_hi
  return [...new Set([...calm, ...S.fillerLines])].filter((x) => message.includes(x))
}

export function doubledPrices(message, names) {
  const seen = new Set(), bad = []
  for (const name of names) {
    // "<crop> ₹p", "<crop>: ₹p", and the mandi-move line "<crop> ... ₹old ... ₹new"
    for (const m of message.matchAll(new RegExp(`${name}(?::)? ₹([\\d,]+)|${name} [^\\n₹·]*₹[\\d,]+[^\\n₹·]*₹([\\d,]+)`, 'g'))) {
      const key = `${name} ${m[1] || m[2]}`
      if (seen.has(key)) bad.push(key)
      seen.add(key)
    }
  }
  return bad
}

// a crop price in the post from fewer mandis than max(5, half that crop's own usual count) on ITS day
export function thinLines(run) {
  const m = run.model.mandi
  if (!m) return []
  const box = mandiBlock(run.message)
  return [...m.shown, ...(m.extra || []), ...(m.fourth ? [m.fourth] : [])].filter((c) => box.includes(`${c.name} ₹`)).filter((c) => {
    const counts = new Map()
    for (const r of run.rows) if (r.commodity_en === c.crop.mandi_en && r.price_date < c.date) (counts.get(r.price_date) || counts.set(r.price_date, new Set()).get(r.price_date)).add(r.market)
    const last = [...counts.keys()].sort().slice(-BOX.usualDays).map((d) => counts.get(d).size)
    return c.nMandis < Math.max(BOX.minMandis, Math.ceil(BOX.thinRatio * (last.length ? median(last) : 0)))
  }).map((c) => `${c.crop.en} ${c.nMandis}`)
}

// how many prices of the post's mandi line carry their own date
export const datedPrices = (run) => mandiBlock(run.message).match(new RegExp(`₹[\\d,]+ \\(\\d+ (?:${S.months.join('|')})\\)`, 'g'))?.length || 0

export function measure(runs, data = loadData()) {
  const rain = data.weatherAdvice.find((r) => r.id === 'rain')
  const rainText = [...rain.risk_hi, ...rain.do_hi, ...rain.dont_hi]
  const content = runs.map((r) => contentLines(r.message))
  const worst = new Map()
  for (let i = 0; i < runs.length; i++) {
    const count = new Map()
    for (const lines of content.slice(i, i + 7)) for (const l of new Set(lines)) count.set(l, (count.get(l) || 0) + 1)
    for (const [l, n] of count) if (n > (worst.get(l) || 0)) worst.set(l, n)
  }
  const pairs = content.slice(1).map((lines, i) => ({ date: runs[i + 1].date, shared: [...new Set(lines)].filter((l) => content[i].includes(l)) })).filter((p) => p.shared.length >= 2)
  const names = [...new Set(runs.flatMap((r) => [...(r.model.mandi?.shown || []), ...(r.model.mandi?.extra || [])].map((c) => c.name)))]
  const pick = (fn) => runs.filter(fn).map((r) => r.date)
  return {
    filler: pick((r) => fillerIn(r.message, data).length),
    rainUnder5: pick((r) => Math.max(r.weather.days[0].rainMm, r.weather.days[1]?.rainMm ?? 0) < 5 && rainText.some((t) => r.message.includes(t))),
    doubled: pick((r) => doubledPrices(r.message, names).length),
    maxRepeat: Math.max(0, ...worst.values()),
    repeated: [...worst].filter(([, n]) => n > 2).map(([line, n]) => ({ line, n })),
    pairs,
    short: pick((r) => r.message.length < 600), over1100: pick((r) => r.message.length > 1100), over1400: pick((r) => r.message.length > 1400),
    thin: pick((r) => thinLines(r).length),
    dated: pick((r) => datedPrices(r)), datedPrices: runs.reduce((n, r) => n + datedPrices(r), 0),
    stale: pick((r) => r.model.mandi && !r.model.mandi.isYesterday),
  }
}

const ROWS = [
  ['1. Posts with a filler sentence', (m) => m.filler.length],
  ['2. Posts with a rain or irrigation warning for under 5 mm', (m) => m.rainUnder5.length],
  ['3. Posts where the same crop price is printed twice', (m) => m.doubled.length],
  ['4a. Highest repeats of one line in any 7 posts', (m) => m.maxRepeat],
  ['4b. Consecutive pairs sharing 2 or more lines', (m) => m.pairs.length],
  ['5a. Posts under 600 characters', (m) => m.short.length],
  ['5b. Posts over 1,100 characters', (m) => m.over1100.length],
  ['5c. Posts over 1,400 characters', (m) => m.over1400.length],
  ['6. Posts with a mandi line from too few mandis', (m) => m.thin.length],
  ['7. Posts with a mandi date older than yesterday', (m) => m.stale.length],
  ['8. Posts whose price line carries a per-crop date (and prices so dated)', (m) => `${m.dated.length} (${m.datedPrices})`],
]

async function main() {
  const m = measure(await simulate())
  for (const [name, fn] of ROWS) console.log(`${name}: ${fn(m)}`)
  for (const r of m.repeated) console.log(`  ${r.n}x ${r.line}`)
  for (const p of m.pairs) console.log(`  pair ${p.date}: ${p.shared.join(' | ')}`)
  const which = process.argv[process.argv.indexOf('--save') + 1]
  if (!process.argv.includes('--save') || !['before', 'after'].includes(which)) return
  const dir = new URL('../../docs/review/batch31f/', import.meta.url)
  mkdirSync(dir, { recursive: true })
  const store = new URL('simulation.json', dir)
  const saved = existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : {}
  saved[which] = Object.fromEntries(ROWS.map(([name, fn]) => [name, fn(m)]))
  writeFileSync(store, `${JSON.stringify(saved, null, 1)}\n`)
  writeFileSync(new URL('SIMULATION.md', dir), `# Batch 31F - ${DAYS} posts, ${FROM} to ${addDays(FROM, DAYS - 1)}

Made by \`node scripts/morning/simulate.mjs --save before|after\`, fully offline. **Weather, mandi prices and listings are invented test inputs**
(the six rain fixtures plus "about 1 mm" and "about 6 mm", one per day in turn; a thin mandi day every 6th day, a missing one every 9th).
Schemes, money facts, fairs, crop lines and advice are the real data files. BEFORE is the code on main when Batch 31F started (number 8 did
not exist then). AFTER includes the 31F-2 follow-up: number 6 now means fewer than max(5, half the crop's usual mandis) on that crop's own day.

| number | BEFORE | AFTER |
|---|---|---|
${ROWS.map(([name]) => `| ${name} | ${saved.before?.[name] ?? '-'} | ${saved.after?.[name] ?? ''} |`).join('\n')}
`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
