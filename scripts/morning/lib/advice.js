// Batch 31 (Part W) - the weather advice block: the real weather, ONE main risk, what to do and (only when a source supports it)
// what not to do. Rules and every Hindi sentence live in data/morning/weather-advice.json. A rule whose input is missing never fires.
import { divisionWeather, RAIN_WARN_MM } from './division.js'
import { addDays, daysBetween } from './ist.js'
import { ANCHOR } from './themes.js'

export const THRESHOLDS = {
  frostMin: 4, coldMin: 8, rainMm: RAIN_WARN_MM,
  rustMaxTemp: 22, rustMinTemp: 12, rustHumidity: 85, rustDays: 2,
  aphidCloud: 70, aphidDays: 2,
  repeatDays: 3, // the same rule on more days than this in a row shows as a one-line reminder
  blockMaxChars: 420,
}
const PRECEDENCE = ['frost', 'rain', 'rust', 'aphid', 'cold_livestock', 'fog']
const FOG = [45, 48]
const WINTER_CHECK = 3 // days looked at for rust and aphid (today and the next two)

const num = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v))

// series: [{ date, tmin, tmax, rainMm, code, rh, cloud }] - which rules fire for the day at series[i]
export function firing(series, i, over = {}) {
  const d = series[i]
  if (!d) return []
  const out = []
  const tmin = num(over.tmin ?? d.tmin)
  const next = series.slice(i, i + WINTER_CHECK)
  const month = Number(d.date.slice(5, 7))
  const winter = month === 12 || month <= 2
  if (tmin !== null && tmin <= THRESHOLDS.frostMin) out.push('frost')
  const mm = over.rainMm ?? Math.max(num(d.rainMm) ?? 0, num(series[i + 1]?.rainMm) ?? 0)
  if (mm >= THRESHOLDS.rainMm) out.push('rain')
  if (winter) {
    const rust = next.filter((x) => num(x.tmax) !== null && num(x.tmin) !== null && x.tmax <= THRESHOLDS.rustMaxTemp && x.tmin <= THRESHOLDS.rustMinTemp && ((num(x.rh) !== null && x.rh >= THRESHOLDS.rustHumidity) || FOG.includes(num(x.code))))
    if (rust.length >= THRESHOLDS.rustDays) out.push('rust')
    const cloudy = next.filter((x) => num(x.cloud) !== null && x.cloud >= THRESHOLDS.aphidCloud)
    if (cloudy.length >= THRESHOLDS.aphidDays) out.push('aphid')
  }
  if (tmin !== null && tmin <= THRESHOLDS.coldMin) out.push('cold_livestock')
  if (FOG.includes(num(over.code ?? d.code))) out.push('fog')
  return PRECEDENCE.filter((r) => out.includes(r))
}

// Batch 31F: a district can have real rain ("moderate" or more) while the Sagar amount is small; a "light" district alone is not enough
const rainOf = (d) => (d.rainReal ? Math.max(d.sagarMm, THRESHOLDS.rainMm) : d.sagarMm)
const usableRule = (r, date, draft) => r && (r.reviewed === true || draft) && (!r.season_months || r.season_months.includes(Number(date.slice(5, 7))))

// model: { date, weather, districts, officialWarning, skyDays? }  rules: data/morning/weather-advice.json
// -> { ruleId, risk, do, dont, also: {ruleId, risk}|null, reminder, fired: [], held: [], used: [rule] }
export function buildAdvice(model, rules, { draft = false } = {}) {
  const byId = Object.fromEntries((rules || []).map((r) => [r.id, r]))
  const date = model.date
  // Batch 31F: the wording of the day. Past weather is not stored, so which days a rule fired cannot be replayed; instead the days since
  // ANCHOR are counted through the whole list. That is the least-recently-used order, and with 7 or more wordings none returns within 7 days.
  const days = daysBetween(ANCHOR, date)
  const pick = (list) => (Array.isArray(list) && list.length ? list[((days % list.length) + list.length) % list.length] : null)
  const d = divisionWeather(model)
  const sky = model.skyDays || [] // [{date, tmin, tmax, rainMm, code, rh, cloud}] of the Sagar centre point, past days included
  const at = (day) => sky.find((x) => x.date === day) || {}
  const series = []
  for (let k = -THRESHOLDS.repeatDays; k < WINTER_CHECK; k++) {
    const day = addDays(date, k)
    const w = model.weather?.days.find((x) => x.date === day)
    const s = at(day)
    series.push({ date: day, tmin: w?.tmin ?? s.tmin ?? null, tmax: w?.tmax ?? s.tmax ?? null, rainMm: w?.rainMm ?? s.rainMm ?? null, code: w?.code ?? s.code ?? null, rh: s.rh ?? null, cloud: s.cloud ?? null })
  }
  const t = THRESHOLDS.repeatDays // index of today
  // today's facts come from the division (six districts), the rest from the centre point
  const over = d ? { tmin: d.tmin, code: d.code, rainMm: rainOf(d) } : {}
  const fired = d ? firing(series, t, over) : []
  const held = fired.filter((id) => !usableRule(byId[id], date, draft))
  const live = fired.filter((id) => !held.includes(id))
  const warning = model.officialWarning || null
  const order = warning ? ['official_warning', ...live] : live
  const ruleId = order[0] || (d ? 'calm' : null)
  const out = { ruleId, risk: null, do: null, dont: null, also: null, reminder: false, fired, held, used: [] }
  if (!ruleId) return out
  if (ruleId === 'official_warning') {
    out.risk = warning.text_hi
    out.do = warning.do_hi || null
    return out
  }
  const rule = byId[ruleId]
  if (!usableRule(rule, date, draft)) return { ...out, ruleId: null }
  out.used.push(rule)
  out.risk = pick(rule.risk_hi)
  out.do = pick(rule.do_hi)
  out.dont = rule.source_url || rule.id === 'calm' ? pick(rule.dont_hi) : null // no source, no "do not" line
  // the same rule for more than repeatDays days in a row: day 4 onward is a short reminder
  if (ruleId !== 'calm') {
    let run = 0
    for (let i = t - 1; i >= 0 && firing(series, i)[0] === ruleId; i--) run++
    out.reminder = run >= THRESHOLDS.repeatDays
  }
  // a second risk only when it concerns something else
  const second = live.slice(1).map((id) => byId[id]).find((r) => r && !(r.crops || []).some((c) => (rule.crops || []).includes(c)))
  if (second && !out.reminder) { out.also = { ruleId: second.id, risk: pick(second.risk_hi) }; out.used.push(second) }
  return out
}
