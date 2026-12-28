// Mandi summary for "कल की मंडी". Reuses the site's own helpers (src/lib/mandi/basket.js etc.), so the headline
// price is the number /msp shows: the latest point of the 30-day stable-basket series of Sagar-division rows.
import { basketSeries } from '../../../src/lib/mandi/basket.js'
import { windowStart } from '../../../src/lib/mandi/mspWindow.js'
import { marketLabel } from '../../../src/lib/mandi/marketNames.js'
import { strings } from '../../../src/lib/i18n/strings.js'
import { CROPS } from '../../../src/content/crops.js'
import { addDays } from './ist.js'
import { MIN_MANDIS as SHARED_MIN_MANDIS } from '../../../src/lib/mandi/pickRule.js'

export const WINDOW_DAYS = 30        // same window as the /msp default tab
export const MAX_CROPS = 4
export const MIN_MANDIS = SHARED_MIN_MANDIS // Batch 23: the same 3 the site uses (src/lib/mandi/pickRule.js); the date choice below stays the post's own
export const MAX_MOVE_PCT = 15       // bigger one-step move than this = suspect data
export const MEDIAN_BAND = [0.5, 2]  // price outside 0.5x..2x of the 30-day median = suspect data
export const FALLBACK_DAYS = 3
export const THIN_RATIO = 0.6       // a day with fewer reporting markets than this share of the usual count is "thin" (Christmas 2026: 14 of 33)

const ALWAYS = ['gehun', 'chana', 'masoor', 'sarson'] // the four rabi crops always eligible
const hiLabel = (k) => strings[k]?.hi
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2) }

// crops that may be shown on a date: the four rabi crops, plus crops whose harvest month is this or last month
export function eligibleCrops(date) {
  const month = Number(date.slice(5, 7)), prev = month === 1 ? 12 : month - 1
  return CROPS.filter((c) => ALWAYS.includes(c.slug) || c.harvest_months.includes(month) || c.harvest_months.includes(prev))
}

// rows: [{commodity_en, market, district, modal_price, price_date}] (Sagar division). -> { date, isYesterday } or null
// A thin day (a holiday, a strike) has far fewer reporting markets than a normal one. The post then uses the newest normal day
// within FALLBACK_DAYS, labelled with its date. Thin = fewer than THIN_RATIO of the median market count of the last 14 reported days.
export function chooseDate(rows, yesterday) {
  const by = new Map()
  for (const r of rows || []) {
    if (r.modal_price == null || !(Number(r.modal_price) > 0) || r.price_date > yesterday) continue
    if (!by.has(r.price_date)) by.set(r.price_date, new Set())
    by.get(r.price_date).add(r.market)
  }
  const counts = [...by.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1)).slice(0, 14).map(([, s]) => s.size)
  const norm = counts.length ? median(counts) : 0
  let first = null
  for (let i = 0; i < FALLBACK_DAYS; i++) {
    const d = addDays(yesterday, -i)
    if (!by.has(d)) continue
    if (first == null) first = { date: d, isYesterday: i === 0 }
    if (by.get(d).size >= THIN_RATIO * norm) return { date: d, isYesterday: i === 0 }
  }
  return first
}

// -> { shown: [...], extra: [...], suspect: [{crop, reason}], skipped: [{crop, reason}] }
export function summarize(rows, date, { maxCrops = MAX_CROPS } = {}) {
  const from = windowStart(WINDOW_DAYS, `${date}T12:00:00Z`)
  const shown = [], suspect = [], skipped = []
  for (const crop of eligibleCrops(date)) {
    const cr = (rows || []).filter((r) => r.commodity_en === crop.mandi_en && r.price_date >= from && r.price_date <= date)
    const onDay = cr.filter((r) => r.price_date === date && Number(r.modal_price) > 0)
    const markets = new Set(onDay.map((r) => r.market))
    if (markets.size < MIN_MANDIS) { skipped.push({ crop: crop.en, reason: `only ${markets.size} mandi(s) on ${date}` }); continue }
    const b = basketSeries(cr)
    const idx = b.series.findIndex((p) => p.date === date)
    if (idx < 0) { skipped.push({ crop: crop.en, reason: `no headline point for ${date} (day skipped by the basket rule)` }); continue }
    const price = b.series[idx].price, prev = idx > 0 ? b.series[idx - 1] : null
    const past = b.series.slice(0, idx).map((p) => p.price)
    if (prev) {
      const pct = Math.abs((price - prev.price) / prev.price) * 100
      if (pct > MAX_MOVE_PCT) { suspect.push({ crop: crop.en, reason: `moved ${pct.toFixed(1)}% vs ${prev.date} (limit ${MAX_MOVE_PCT}%)` }); continue }
    }
    if (past.length >= 3) {
      const med = median(past)
      if (price < MEDIAN_BAND[0] * med || price > MEDIAN_BAND[1] * med) { suspect.push({ crop: crop.en, reason: `price ${price} outside ${MEDIAN_BAND[0]}x-${MEDIAN_BAND[1]}x of 30-day median ${med}` }); continue }
    }
    const best = onDay.reduce((a, r) => (a == null || Number(r.modal_price) > Number(a.modal_price) ? r : a), null)
    shown.push({
      crop, name: crop.hi, price, nMandis: markets.size, date,
      prevDate: prev ? prev.date : null, delta: prev ? price - prev.price : null,
      best: best ? { market: marketLabel(best.market, best.district, hiLabel), price: Math.round(Number(best.modal_price)) } : null,
      series: b.series,
    })
  }
  shown.sort((a, b) => b.nMandis - a.nMandis || (a.crop.slug < b.crop.slug ? -1 : 1))
  return { shown: shown.slice(0, maxCrops), extra: shown.slice(maxCrops), suspect, skipped }
}

// largest absolute % move over the last 3 observed days among shown crops. -> { item, direction, pct } or null
export function trendHeadline(shown) {
  let top = null
  for (const it of shown) {
    const s = it.series
    if (!s || s.length < 3) continue
    const [p0, p1, p2] = s.slice(-3).map((p) => p.price)
    const pct = ((p2 - p0) / p0) * 100
    const direction = p2 > p0 && p1 >= p0 && p2 >= p1 ? 'up' : p2 < p0 && p1 <= p0 && p2 <= p1 ? 'down' : 'mixed'
    if (!top || Math.abs(pct) > Math.abs(top.pct)) top = { item: it, direction, pct }
  }
  return top
}

// the week's change (facts only): latest point vs the newest point at least 7 days older. null when there is none.
export function weekChange(item) {
  const cutoff = addDays(item.date, -7)
  const older = [...item.series].reverse().find((p) => p.date <= cutoff)
  return older ? item.price - older.price : null
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Batch 31 (B4) - the daily box of the new post. Price = the median of the day's modal prices (one per market). A change is shown only
// over markets that reported on BOTH days. No "best market", ever. summarize() above stays for the kill-switch post.
export const BOX = {
  crops: 3,            // lines in the box
  preferred: ['gehun', 'chana', 'sarson'],
  minCommon: 3,        // fewer common markets = no change figure
  prevDays: 3,         // the previous reported day may be at most this many days back
  thinRatio: 0.5,      // Batch 31F: a crop with fewer mandis than this share of its own usual count is left out
  minMandis: 5,        // ... and never fewer than this many, however thin the crop usually is
  lookbackDays: 5,     // each crop takes its own newest day within this many days that has enough mandis
  usualDays: 14,       // ... the usual count is the median over this many of its last reported days
  fourth: ['masoor', 'makka', 'soyabean'], // a fourth line rotates among these when there is room
  outlierFactor: 1.6,  // a single market above this times the day's median is suspect (listed, never named)
}

// one price per market for a crop on a date -> Map(market -> price)
export function marketPrices(rows, crop, date) {
  const by = new Map()
  for (const r of rows || []) {
    if (r.commodity_en !== crop.mandi_en || r.price_date !== date || !(Number(r.modal_price) > 0)) continue
    by.set(r.market, [...(by.get(r.market) || []), Number(r.modal_price)])
  }
  return new Map([...by].map(([m, list]) => [m, median(list)]))
}

// the change over the common markets between `date` and the newest earlier day in [date-maxBack-minBack+1, date-minBack] that has enough of them
function commonChange(rows, crop, date, today, minBack) {
  for (let i = minBack; i < minBack + BOX.prevDays; i++) {
    const prevDate = addDays(date, -i)
    const prev = marketPrices(rows, crop, prevDate)
    const common = [...today.keys()].filter((m) => prev.has(m))
    if (common.length < BOX.minCommon) continue
    const now = median(common.map((m) => today.get(m))), before = median(common.map((m) => prev.get(m)))
    return { prevDate, common: common.length, delta: now - before, prevPrice: before, pct: ((now - before) / before) * 100 }
  }
  return null
}

// the crop's own median mandi count over its last BOX.usualDays reported days before `date`; 0 when it has no history
export function usualMandis(rows, crop, date) {
  const by = new Map()
  for (const r of rows || []) {
    if (r.commodity_en !== crop.mandi_en || r.price_date >= date || !(Number(r.modal_price) > 0)) continue
    if (!by.has(r.price_date)) by.set(r.price_date, new Set())
    by.get(r.price_date).add(r.market)
  }
  const counts = [...by.keys()].sort().slice(-BOX.usualDays).map((d) => by.get(d).size)
  return counts.length ? median(counts) : 0
}

// Batch 31F: the fourth crop of the post of `postDate`: BOX.fourth takes turns by the calendar date, never the previous day's; a crop
// with no other to take turns with shows every other day. No database state: the last week's posts are replayed from the price rows.
export function fourthCrop(rows, postDate) {
  let got = null
  for (let k = 6; k >= 0; k--) {
    const last = got?.crop.slug
    const { extra } = boxSummary(rows, addDays(postDate, -k - 1))
    const pool = extra.filter((c) => BOX.fourth.includes(c.crop.slug)).sort((a, b) => (a.crop.slug < b.crop.slug ? -1 : 1))
    const n = Math.floor(Date.parse(`${addDays(postDate, -k)}T00:00:00Z`) / 86400000) // the date of the post being replayed
    const turn = pool.length === 1 ? (n % 2 === 0 ? [pool[0]] : []) : pool.map((_, i) => pool[(n + i) % pool.length])
    got = turn.find((c) => c.crop.slug !== last) || null
  }
  return got
}

// the fewest mandis a crop's price of `date` may come from: half its own usual count, and never under the floor
export const mandiFloor = (rows, crop, date) => Math.max(BOX.minMandis, Math.ceil(BOX.thinRatio * usualMandis(rows, crop, date)))
const tooFew = (rows, crop, date, n) => (n >= mandiFloor(rows, crop, date) ? null
  : { crop: crop.en, reason: `thin: ${n} mandi(s) on ${date}, needs ${mandiFloor(rows, crop, date)} (usually ${usualMandis(rows, crop, date)})` })

// one crop on one day that has enough mandis -> a box item, or null with the reason pushed to `suspect`
function boxItem(rows, crop, date, suspect) {
  const from = windowStart(WINDOW_DAYS, `${date}T12:00:00Z`)
  const today = marketPrices(rows, crop, date)
  const price = median([...today.values()])
  const past = [...new Set((rows || []).filter((r) => r.commodity_en === crop.mandi_en && r.price_date >= from && r.price_date < date).map((r) => r.price_date))]
    .map((d) => marketPrices(rows, crop, d)).filter((x) => x.size >= MIN_MANDIS).map((x) => median([...x.values()]))
  if (past.length >= 3) {
    const med = median(past)
    if (price < MEDIAN_BAND[0] * med || price > MEDIAN_BAND[1] * med) { suspect.push({ crop: crop.en, reason: `price ${price} outside ${MEDIAN_BAND[0]}x-${MEDIAN_BAND[1]}x of 30-day median ${med}` }); return null }
  }
  for (const [market, p] of today) if (p > BOX.outlierFactor * price) suspect.push({ crop: crop.en, reason: `${market} ${p} is above ${BOX.outlierFactor}x the day's median ${price}; not used in any named-mandi line` })
  let change = commonChange(rows, crop, date, today, 1)
  if (change && Math.abs(change.pct) > MAX_MOVE_PCT) { suspect.push({ crop: crop.en, reason: `change ${change.pct.toFixed(1)}% over common markets vs ${change.prevDate} (limit ${MAX_MOVE_PCT}%); not shown` }); change = null }
  let week = commonChange(rows, crop, date, today, 7)
  if (week && Math.abs(week.pct) > MAX_MOVE_PCT) week = null
  return { crop, name: crop.hi, price: Math.round(price), nMandis: today.size, date, prevDate: change?.prevDate ?? null, delta: change ? Math.round(change.delta) : null, pct: change?.pct ?? null, prevPrice: change ? Math.round(change.prevPrice) : null, common: change?.common ?? 0, weekDelta: week ? Math.round(week.delta) : null }
}

// गेहूं, चना, सरसों first, then by the number of mandis
function ordered(all, suspect, skipped) {
  const rank = (c) => { const i = BOX.preferred.indexOf(c.crop.slug); return i < 0 ? BOX.preferred.length : i }
  all.sort((a, b) => rank(a) - rank(b) || b.nMandis - a.nMandis || (a.crop.slug < b.crop.slug ? -1 : 1))
  return { shown: all.slice(0, BOX.crops), extra: all.slice(BOX.crops), suspect, skipped }
}

// the crops of ONE day
export function summarizeDivision(rows, date) {
  const all = [], suspect = [], skipped = []
  for (const crop of eligibleCrops(date)) {
    const n = marketPrices(rows, crop, date).size
    const thin = tooFew(rows, crop, date, n)
    if (thin) { skipped.push(thin); continue }
    const item = boxItem(rows, crop, date, suspect)
    if (item) all.push(item)
  }
  return ordered(all, suspect, skipped)
}

// The price box of the post after `yesterday`: every crop takes its own newest day, up to BOX.lookbackDays back, with enough mandis
// (weekends, holidays and the latest day arrive thin). `date` is the newest of the chosen days, null when no crop qualifies.
export function boxSummary(rows, yesterday) {
  const all = [], suspect = [], skipped = []
  for (const crop of eligibleCrops(yesterday)) {
    let why = null, found = false
    for (let i = 0; i < BOX.lookbackDays && !found; i++) {
      const d = addDays(yesterday, -i)
      const n = marketPrices(rows, crop, d).size
      if (!n) continue
      const thin = tooFew(rows, crop, d, n)
      if (thin) { why = why || thin; continue }
      found = true
      const item = boxItem(rows, crop, d, suspect)
      if (item) all.push(item)
    }
    if (!found) skipped.push(why || { crop: crop.en, reason: `no price in the last ${BOX.lookbackDays} days` })
  }
  const out = ordered(all, suspect, skipped)
  return { ...out, date: [...out.shown, ...out.extra].map((c) => c.date).sort().at(-1) || null }
}
