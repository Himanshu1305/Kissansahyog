// Batch 31 - a 22-day rehearsal (24 Dec to 14 Jan) of the morning post, fully offline. Weather, mandi rows, a warning, a manual lead and one
// extra deadline are made up here (and only here); every Hindi sentence comes from strings.hi.js and data/morning/*.json.
import { readFileSync } from 'node:fs'
import { generate, loadData } from '../../../scripts/morning/lib/generate.js'
import { addDays } from '../../../scripts/morning/lib/ist.js'
import { DISTRICTS } from '../../../scripts/morning/lib/districts.js'

export const SIM_FROM = '2026-12-24'
export const SIM_DAYS = 22
const fx = JSON.parse(readFileSync(new URL('../../fixtures/sim-31.json', import.meta.url), 'utf8'))

const DRY = { tmin: 11, tmax: 27, rainMm: 0, code: 1, cloud: 20, rh: 55 }
export const conditions = (date) => ({ ...DRY, ...(fx.weather[date] || {}) })

const day = (date) => { const c = conditions(date); return { date, tmin: c.tmin, tmax: c.tmax, rainProb: c.rainMm ? 70 : 0, rainMm: c.rainMm, windMax: 8, code: c.code } }
const weatherFor = (date) => ({ provider: 'fixture', source: 'fixture', days: [0, 1, 2].map((n) => day(addDays(date, n))) })

const MARKETS = ['Sagar APMC', 'Khurai APMC', 'Bina APMC', 'Rehli APMC', 'Damoh APMC', 'Chhatarpur APMC']
const BASE = { Wheat: 2600, Gram: 5600, Mustard: 6100 }
export function mandiRows(date) {
  const rows = []
  for (let i = 1; i <= 34; i++) {
    const d = addDays(date, -i)
    for (const [crop, base] of Object.entries(BASE)) {
      MARKETS.forEach((name, m) => {
        // on the "thin" days only two of the usual markets report, the rest are other markets
        const market = fx.thinDays.includes(d) && m > 1 ? `Other ${name}` : name
        const bump = crop === 'Wheat' && d === fx.moveDay ? 130 : 0
        rows.push({ commodity_en: crop, market, district: name.split(' ')[0], price_date: d, modal_price: base + m * 8 + ((i * 3 + m) % 3) * 4 + bump })
      })
    }
  }
  return rows
}

export function simData() {
  const data = loadData()
  return { ...data, schemes: [...data.schemes, ...fx.schemes], manualLeads: fx.manualLeads }
}

export async function simulateDay(date, { data = simData(), sawaal = fx.sawaal, listings = fx.listings, draft = false, rows = null } = {}) {
  const loaders = {
    weather: async () => weatherFor(date),
    mandi: async () => ({ rows: rows || mandiRows(date), flag: 'fixture' }),
    districts: async () => DISTRICTS.map((d) => {
      const weather = weatherFor(date)
      const drop = d.id === 'Damoh' ? conditions(date).damohDrop || 0 : 0
      weather.days = weather.days.map((x, i) => (i === 0 ? { ...x, tmin: x.tmin - drop } : x))
      return { id: d.id, key: d.key, source: 'cache', weather, reason: '' }
    }),
    sky: async () => [-3, -2, -1, 0, 1, 2].map((n) => { const dd = addDays(date, n), c = conditions(dd); return { date: dd, tmin: c.tmin, tmax: c.tmax, rainMm: c.rainMm, code: c.code, cloud: c.cloud, rh: c.rh } }),
    sawaal: async () => sawaal,
    listings: async () => listings,
    warnings: async () => fx.warnings[date] || null,
    yesterdayPoll: async () => null,
  }
  return generate({ date, draft, data, loaders, nowIso: `${date}T00:30:00Z`, env: {} })
}

export async function simulate({ from = SIM_FROM, days = SIM_DAYS, ...opts } = {}) {
  const out = []
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i)
    out.push({ date, ...(await simulateDay(date, opts)) })
  }
  return out
}
