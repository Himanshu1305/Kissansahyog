// Batch 31 - the weather of the WHOLE division as one set of numbers (not six repeated lines). Pure: model in, facts out.
// Uses the six district summaries when they exist; otherwise the Sagar forecast alone. No Hindi in this file.
import { levelIndex } from '../../../src/lib/weather/rainVerdict.js'

export const PALA_TMIN_C = 4        // forecast minimum at or below this = "pala watch" (a risk, never a frost warning)
export const DISTRICT_SPREAD_C = 4  // a district is named only when the district minimums differ by this much or more

// Batch 31F: rain worth a warning. The ICAR-CRIDA bulletin the rain rule cites (NAAS, 5 Feb 2021) says to postpone irrigation and
// chemicals on "chances of light rainfall" but names no amount, so the Batch 31F figure is used: 5 mm in the Sagar forecast, or
// "moderate" or more anywhere in the division. An official warning is handled separately and always wins.
export const RAIN_WARN_MM = 5

const round = (n) => Math.round(Number(n))

// -> null (no weather at all) or { tmin, tmax, code, level, mm, rainDay: 0|1|null, rainReal, sagarMm, coldest: {id, nameHi, tmin}|null, spread, pala, districtsUsed }
export function divisionWeather(model) {
  const w = model.weather, v = model.verdict
  const list = (model.districts || []).filter((d) => d.available && d.today)
  if (!list.length && !(w && v)) return null
  const d0 = w ? w.days[0] : null
  const mins = list.length ? list.map((d) => d.today.tmin) : [round(d0.tmin)]
  const maxs = list.length ? list.map((d) => d.today.tmax) : [round(d0.tmax)]
  const tmin = Math.min(...mins), tmax = Math.max(...maxs)
  const spread = Math.max(...mins) - tmin
  const coldestItem = list.length && spread >= DISTRICT_SPREAD_C ? list.find((d) => d.today.tmin === tmin) : null

  // rain: today anywhere in the division, else tomorrow anywhere. The amount is the Sagar forecast's when Sagar itself has the rain.
  const todayLevels = [v ? v.windows.today.level : 'dry', ...list.map((d) => d.today.level)]
  const tomorrowLevels = [v && v.days[1] ? v.days[1].level : 'dry', ...list.map((d) => d.tomorrow || 'dry')]
  const top = (levels) => levels.reduce((best, x) => (levelIndex(x) > levelIndex(best) ? x : best), 'dry')
  const todayMm = v ? v.windows.today.mm ?? 0 : 0
  const tomorrowMm = Math.max((v && v.days[1] ? v.days[1].mm : 0) ?? 0, w?.days[1]?.rainMm ?? 0)
  const real = (levels, amount) => amount >= RAIN_WARN_MM || levelIndex(top(levels)) >= levelIndex('moderate')
  const realToday = real(todayLevels, todayMm), realTomorrow = real(tomorrowLevels, tomorrowMm)
  let rainDay = null, level = 'dry', mm = 0
  // today's rain is named first, unless it is only a drizzle and tomorrow brings real rain
  if (top(todayLevels) !== 'dry' && (realToday || !realTomorrow)) { rainDay = 0; level = top(todayLevels); mm = todayMm }
  else if (top(tomorrowLevels) !== 'dry' || realTomorrow) { rainDay = 1; level = top(tomorrowLevels); mm = tomorrowMm }

  return {
    tmin, tmax, code: d0 ? d0.code : null, level, mm, rainDay, spread,
    rainReal: realToday || realTomorrow, sagarMm: Math.max(todayMm, tomorrowMm),
    coldest: coldestItem ? { id: coldestItem.id, nameHi: coldestItem.nameHi, tmin } : null,
    pala: tmin <= PALA_TMIN_C,
    districtsUsed: list.length,
  }
}
