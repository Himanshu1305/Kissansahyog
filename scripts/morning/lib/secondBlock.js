// Batch 31C - the "second block": ONE small item every day between the theme block and the mandi box, so the bottom of the post is
// never empty. First available kind wins: 1 the next fair, only on its countdown days (FAIR_COUNTDOWN_DAYS), 2 nearby live listings,
// 3 one money / scheme fact, 4 the crop-stage line (which already has its own block, so nothing is printed twice).
// No database state: like the themes, the days since ANCHOR are replayed, so a listing or a fact does not return within REPEAT_DAYS.
// The fair line shows on at most 4 days per fair (Batch 31D), so it needs no repeat rule of its own.
// Batch 31D: nothing the theme, the lead or a reminder of the SAME day prints (same id, or same "topic") is chosen here.
import { S, fmt } from '../strings.hi.js'
import { addDays, daysBetween } from './ist.js'
import { ok, themeOfWeekday, ANCHOR } from './themes.js'
import { melaItems, pickMela } from './content.js'
import { pickNearby } from './nearby.js'
import { pickLead } from './lead.js'
import { keysOf } from './printed.js'

export const FAIR_COUNTDOWN_DAYS = [14, 7, 3, 1]
export const FAIR_WITHIN_DAYS = 14
export const REPEAT_DAYS = 7

const human = (iso) => fmt(S.dataDateLabel, { d: Number(iso.slice(8)), m: S.months[Number(iso.slice(5, 7)) - 1] })

function fairItem(date, data, draft, blocked) {
  const f = melaItems(date, data, draft, FAIR_WITHIN_DAYS).find((i) => FAIR_COUNTDOWN_DAYS.includes(i.days))
  if (!f || blocked.has(f.id)) return null
  const dates = f.to > f.from ? fmt(S.melaDates, { date: human(f.from), date2: human(f.to) }) : human(f.from)
  const place = f.place ? fmt(S.secondFairPlace, { place: f.place }) : ''
  return { kind: 'fair', ids: [f.id], lines: [fmt(S.secondFair, { title: f.title, place, dates, days: f.days })], shown: [{ id: f.id, source: 'events.json' }], unreviewed: f.unrev ? [f.id] : [] }
}

// a money fact gives its first line (one that only introduces a list, ending in ':', cannot stand alone); a scheme gives its news line
export function moneyPool(data, date, draft) {
  const facts = (data.moneyFacts || []).filter((m) => ok(m, date, draft) && m.lines_hi?.length && !m.lines_hi[0].trim().endsWith(':'))
    .map((m) => ({ it: m, text: m.lines_hi[0] }))
  const schemes = (data.schemes || []).filter((s) => ok(s, date, draft) && s.news_hi && (!s.deadline || s.deadline >= date))
    .map((s) => ({ it: s, text: fmt(S.schemeNews, { title: s.title_hi, news: s.news_hi }) }))
  return [...facts, ...schemes]
}

function moneyItem(date, data, draft, used, blocked) {
  const last = (p) => [p.it.id, p.it.topic].filter(Boolean).map((k) => used.get(k) || '').sort().at(-1)
  // two records may tell the same fact (same "topic"): they count as one. `blocked` holds ids and topics.
  const free = moneyPool(data, date, draft).filter((p) => !blocked.has(p.it.id) && !blocked.has(p.it.topic) && (!last(p) || daysBetween(last(p), date) >= REPEAT_DAYS))
  free.sort((a, b) => (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0))
  const p = free[0]
  if (!p) return null
  return { kind: 'money', ids: [p.it.id], keys: [p.it.id, p.it.topic].filter(Boolean), lines: [fmt(S.secondMoney, { text: p.text })],
    shown: [{ id: p.it.id, source: p.it.source_name }], unreviewed: p.it.reviewed === true || p.it.verified === true ? [] : [p.it.id] }
}

// today: { lead, themeKind, mela, cropLine }; printed: ids today's post already shows; themeDays: Map(date -> ids the theme of that day names) from themeFor().
// Every earlier day must come out as it did when it was posted, so the replay uses only the date and the data - never that
// day's lead (weather and prices are not known later). The one choice that does depend on the lead is today's fair line: on a
// Tuesday whose theme block gave way to a warning the fair shows, while a later replay assumes it did not; that only makes the
// replay hold one listing or fact back a little longer, it can never bring one back early.
export function pickSecond(date, { data, listings = [], draft = false, today, themeDays = new Map(), printed = [], env = process.env }) {
  const used = new Map()      // money fact id / topic -> last day shown
  const listed = new Map()    // listing id -> last day shown
  let yesterdayCategories = new Set()
  let got = null
  for (let d = date < ANCHOR ? date : ANCHOR; d <= date; d = addDays(d, 1)) {
    const now = d === date
    // the deadline lead and the reminder lines come from the data alone, so an earlier day is replayed exactly
    const lead = pickLead({ date: d, schemes: data.schemes, manualLeads: data.manualLeads })
    const blocked = keysOf([...(themeDays.get(d) || []), ...(lead.items || []).map((i) => i.id), ...lead.reminders.map((r) => r.id), ...(now ? printed : [])], data)
    const fullFair = now ? !!today.mela : !!pickMela(d, { data, draft, env })
    const countdown = now ? today.lead === 'theme' && today.themeKind === 'mela' : themeOfWeekday(d) === 'mela'
    let pick = fullFair || countdown ? null : fairItem(d, data, draft, blocked)
    if (!pick) {
      const fresh = listings.filter((l) => (!l.created_at || l.created_at.slice(0, 10) <= d) && !(listed.has(l.id) && daysBetween(listed.get(l.id), d) < REPEAT_DAYS))
      const n = pickNearby(fresh, data.places, d, { skipCategories: yesterdayCategories })
      if (n) pick = { kind: 'nearby', ids: n.ids, categories: n.categories, lines: n.lines, shown: n.ids.map((id) => ({ id: `listing:${id}`, source: 'live marketplace listing' })), unreviewed: [] }
    }
    if (!pick) pick = moneyItem(d, data, draft, used, blocked)
    yesterdayCategories = new Set(pick?.categories || [])
    if (pick?.kind === 'nearby') for (const id of pick.ids) listed.set(id, d)
    if (pick?.kind === 'money') for (const k of pick.keys) used.set(k, d)
    if (now) got = pick
  }
  // nothing else today: the crop-stage line is the second block (it is printed by its own block)
  const taken = keysOf(printed, data)
  if (!got && today.cropLine && ![...keysOf([today.cropLine.id], data)].some((k) => taken.has(k))) got = { kind: 'crop-stage', ids: [today.cropLine.id], lines: [], shown: [], unreviewed: [] }
  return got
}
