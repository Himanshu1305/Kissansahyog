// Batch 31 (Part B3) - ONE theme block that changes with the weekday. Everything is decided by the date: the days since ANCHOR are
// replayed, each day takes the least recently used item of its bank, so no item can come back within NO_REPEAT_DAYS. No database state.
import { S, fmt } from '../strings.hi.js'
import { addDays, daysBetween, weekday } from './ist.js'
import { hasStaleDeadline, approvalExpired } from './freshness.js'
import { melaItems } from './content.js'
import { moneyPool } from './secondBlock.js'
import { BANNED } from './lintWords.js'

export const ANCHOR = '2026-12-01'
export const NO_REPEAT_DAYS = 28
export const ORDER = ['scheme', 'mela', 'sawaal', 'gyaan', 'pest', 'kahawat', 'recap'] // Monday .. Sunday
export const FRIDAY_FALLBACK = 'saving'
export const themeOfWeekday = (date) => ORDER[(weekday(date) + 6) % 7]

const human = (iso) => fmt(S.dataDateLabel, { d: Number(iso.slice(8)), m: S.months[Number(iso.slice(5, 7)) - 1] })
const inWindow = (it, date) => (!it.show_from || it.show_from <= date) && (!it.show_until || date <= it.show_until)
const inSeason = (it, date) => !it.season_months && !it.months ? true : (it.season_months || it.months).includes(Number(date.slice(5, 7)))
export const ok = (it, date, draft) => (it.reviewed === true || it.verified === true || draft) && inWindow(it, date) && inSeason(it, date) && it.lint_blocked !== true && !approvalExpired(it, date) && !hasStaleDeadline(it, date)

// -> the item of `pool` not used for the longest time and not within NO_REPEAT_DAYS; null when all are too recent
export function leastRecent(pool, used, date) {
  const free = pool.filter((it) => !used.has(it.key) || daysBetween(used.get(it.key), date) >= NO_REPEAT_DAYS)
  free.sort((a, b) => ((used.get(a.key) || '') < (used.get(b.key) || '') ? -1 : (used.get(a.key) || '') > (used.get(b.key) || '') ? 1 : 0))
  return free[0] || null
}

const keyed = (bank, list) => list.map((it) => ({ ...it, key: `${bank}:${it.id}` }))
const src = (it) => ({ id: it.id, source: it.source_name || it.attribution || (it.sources || []).map((x) => x.name).join(' + ') || 'none' })

// ---- the answer of a question may only be quoted when it names no medicine, dose, product or quantity
export function quotableAnswer(q) {
  const text = String(q.answer_hi || '').trim()
  const all = `${q.question_hi} ${text}`
  if (!text || S.doseWords.some((w) => all.includes(w)) || BANNED.some((w) => all.includes(w))) return null
  if (/\d\s*(%|ml|kg|g\b)/i.test(text) || /https?:|kissansahyog|\d{10}/.test(all)) return null
  const two = text.split(/(?<=[\u0964?!])\s+/).slice(0, 2)
  if (two.some((l) => l.length > 130) || String(q.question_hi).length > 110) return null
  return two
}

const builders = {
  scheme(date, ctx, used) {
    const { data, draft } = ctx
    const facts = keyed('money', (data.moneyFacts || []).filter((m) => ok(m, date, draft)))
    const schemes = keyed('scheme', (data.schemes || []).filter((s) => ok(s, date, draft) && (!s.deadline || s.deadline >= date)))
    const it = leastRecent([...schemes, ...facts], used, date)
    if (!it) return null
    const lines = []
    if (it.lines_hi) lines.push(...it.lines_hi)
    else {
      lines.push(it.news_hi ? fmt(S.schemeNews, { title: it.title_hi, news: it.news_hi }) : it.title_hi)
      if (it.who_hi) lines.push(fmt(S.schemeWho, { who: it.who_hi }))
      if (it.action_hi) lines.push(it.action_hi)
      if (it.deadline) lines.push(fmt(S.schemeNext, { date: human(it.deadline) }))
      if (it.howto?.where_hi) lines.push(fmt(S.schemeApply, { where: it.howto.where_hi }))
      lines.push(S.schemeRemember)
    }
    lines.push(fmt(S.slotSchemeSource, { source: it.source_name }))
    return { title: S.themeScheme, lines, linkKey: it.lines_hi && it.id === 'm01' ? 'msp' : 'scheme', items: [it] }
  },
  mela(date, ctx) {
    const items = melaItems(date, ctx.data, ctx.draft)
    if (items.length) {
      const [first, next] = items
      const lines = [fmt(S.melaName, { title: first.title, place: first.place }),
        first.to > first.from ? fmt(S.melaDates, { date: human(first.from), date2: human(first.to) }) : human(first.from),
        first.days === 0 ? fmt(S.melaRunning, { title: first.title, date: human(first.to) }) : fmt(S.melaDaysLeft, { days: first.days })]
      if (first.why) lines.push(fmt(S.melaWhy, { why: first.why }))
      if (next) lines.push(fmt(S.melaNext, { title: next.title, place: next.place, date: human(next.from) }))
      lines.push(S.melaRemember)
      return { title: S.themeMela, lines, linkKey: 'mela', items: [], shown: items.slice(0, 2).map((i) => ({ id: i.id, source: 'events.json' })), unreviewed: items.slice(0, 2).filter((i) => i.unrev).map((i) => i.id) }
    }
    // no fair within 30 days: a reviewed festival with a farming angle, else fall through
    const f = (ctx.data.events || []).find((e) => e.kind === 'festival' && e.why_hi && e.scope !== 'far' && e.date > date && daysBetween(date, e.date) <= 30 && ok(e, date, ctx.draft))
    return f ? { title: S.themeFestival, lines: [fmt(S.festivalDays, { title: f.title_hi, days: daysBetween(date, f.date), date: human(f.date) }), f.why_hi, S.melaRemember], linkKey: 'mela', items: [], shown: [src(f)] } : null
  },
  sawaal(date, ctx, used) {
    const pool = keyed('sawaal', (ctx.sawaal || []).filter((q) => q.slug && (!q.season || ['rabi', 'all'].includes(q.season)) && quotableAnswer(q)))
    const it = leastRecent(pool, used, date)
    if (!it) return null
    return { title: S.themeSawaal, lines: [fmt(S.sawaalQuestion, { text: it.question_hi }), ...quotableAnswer(it), S.sawaalMore], linkKey: 'sawaal', linkPath: `/sawaal/${it.slug}`, items: [{ ...it, source_name: 'kisan_sawaal' }] }
  },
  gyaan(date, ctx, used) {
    const it = leastRecent(keyed('gyaan', (ctx.data.gyaanFarm || []).filter((g) => ok(g, date, ctx.draft))), used, date)
    if (!it) return null
    return { title: S.themeGyaan, lines: [it.text_hi, fmt(S.slotSchemeSource, { source: it.source_short || it.source_name })], linkKey: 'sawaal', items: [it] }
  },
  pest(date, ctx, used) {
    const it = leastRecent(keyed('pest', (ctx.data.pests || []).filter((p) => ok(p, date, ctx.draft))), used, date)
    if (!it) return builders.saving(date, ctx, used)
    return { kind: 'pest', title: S.themePest, lines: [fmt(S.pestSee, { text: it.see_hi }), fmt(S.pestDo, { text: it.do_hi })], linkKey: 'sawaal', items: [it] }
  },
  saving(date, ctx, used) {
    const it = leastRecent(keyed('tip', (ctx.data.savingTips || []).filter((t) => ok(t, date, ctx.draft))), used, date)
    if (!it) return null
    return { kind: 'saving', title: S.themeSaving, lines: [it.text_hi], linkKey: 'browse', items: [it] }
  },
  kahawat(date, ctx, used) {
    // Batch 31C: a saying of this month (season_months) comes first; when none is free, a general one. 28-day no-repeat as before.
    const pool = keyed('kahawat', (ctx.data.kahawat || []).filter((k) => ok(k, date, ctx.draft)))
    const month = Number(date.slice(5, 7))
    const it = leastRecent(pool.filter((k) => k.season_months?.includes(month)), used, date) || leastRecent(pool.filter((k) => !k.season_months), used, date)
    if (!it) return null
    const lines = [`"${it.kahawat_hi}" ${it.attribution ? fmt(S.kahawatBy, { who: it.attribution }) : `(${S.kahawatFolk})`}`]
    if (it.is_weather_prediction) lines.push(S.kahawatNotForecast)
    lines.push(fmt(S.kahawatMeaningLine, { meaning: it.meaning_hi }), fmt(S.kahawatLesson, { lesson: it.farm_lesson_hi }))
    return { title: S.themeKahawat, lines, linkKey: 'sawaal', items: [it] }
  },
  recap(date, ctx, used) {
    const lines = []
    const reminded = (s) => ctx.today === date && !!ctx.reminded?.has(s.id) // its reminder line is right below this block
    if (ctx.today === date) {
      for (const c of (ctx.mandi?.shown || []).slice(0, 3)) {
        if (c.weekDelta == null) continue
        lines.push(c.weekDelta === 0 ? fmt(S.recapSameLine, { crop: c.name, price: c.price.toLocaleString('en-IN') }) : fmt(S.recapMoveLine, { crop: c.name, price: c.price.toLocaleString('en-IN'), arrow: c.weekDelta > 0 ? S.mandiArrowUp : S.mandiArrowDown, delta: Math.abs(c.weekDelta) }))
      }
    }
    const melas = melaItems(date, ctx.data, ctx.draft).filter((m) => m.days > 0 && m.days <= 7)
    for (const m of melas) lines.push(fmt(S.recapMelaLine, { title: m.title, days: m.days, date: human(m.from) }))
    const due = (ctx.data.schemes || []).filter((x) => ok(x, date, ctx.draft) && x.deadline && x.deadline >= date && daysBetween(date, x.deadline) <= 7 && !reminded(x))
    for (const s of due) lines.push(fmt(S.recapDeadline, { title: s.title_hi, date: human(s.deadline) }))
    // Batch 31F: the "note the dates" line only with dated lines under it, and one fact that says something (never just title + audience)
    const dated = lines.splice(lines.length - melas.length - due.length, melas.length + due.length)
    const pool = moneyPool(ctx.data, date, ctx.draft).filter((p) => !reminded(p.it)).map((p) => ({ ...p.it, text: p.text, key: `${p.it.lines_hi ? 'money' : 'scheme'}:${p.it.id}` }))
      .sort((a, b) => Number(!!a.lines_hi) - Number(!!b.lines_hi)) // a scheme before a money fact when both are equally unused
    const one = leastRecent(pool, used, date)
    if (one) lines.push(fmt(S.recapFact, { text: one.text }))
    if (dated.length) lines.push(S.recapRemember, ...dated)
    if (!lines.length) return null
    return { title: S.themeRecap, lines, linkKey: 'mandi', items: one ? [one] : [], shown: [...melas.map((m) => ({ id: m.id, source: 'events.json' })), ...due.map(src), ...(one ? [src(one)] : [])], unreviewed: melas.filter((m) => m.unrev).map((m) => m.id) }
  },
}

// the theme of ONE day: the weekday's own, else the next in the list (wrapping), else none
function buildDay(date, ctx, used) {
  const start = ORDER.indexOf(themeOfWeekday(date))
  for (let i = 0; i < ORDER.length; i++) {
    const want = ORDER[(start + i) % ORDER.length]
    const got = builders[want](date, ctx, used)
    if (!got) continue
    for (const it of got.items) used.set(it.key, date)
    return { ...got, kind: got.kind || want, wanted: themeOfWeekday(date), shown: got.shown || got.items.map(src), unreviewed: got.unreviewed || got.items.filter((i) => i.reviewed !== true && i.verified !== true && !i.key.startsWith('sawaal:')).map((i) => i.id) }
  }
  return null
}

// ctx: { data, sawaal, mandi, draft } -> { theme, next, history: [{date, keys}] }  (next = tomorrow's theme, for the teaser)
export function themeFor(date, ctx) {
  const used = new Map()
  const history = []
  const days = new Map() // Batch 31C: date -> theme item ids, for every replayed day (the second block must not repeat them)
  const run = { ...ctx, today: date }
  let theme = null
  for (let d = date < ANCHOR ? date : ANCHOR; d <= date; d = addDays(d, 1)) {
    const t = buildDay(d, run, used)
    if (d > addDays(date, -NO_REPEAT_DAYS)) history.push({ date: d, keys: (t?.items || []).map((i) => i.key) })
    days.set(d, [...(t?.items || []), ...(t?.shown || [])].map((i) => i.id))
    if (d === date) theme = t
  }
  const next = buildDay(addDays(date, 1), run, new Map(used))
  return { theme, next, history, days }
}

// -> the item keys that appear twice within the replayed window (must always be empty)
export function repeats(history) {
  const seen = new Set(), bad = []
  for (const h of history) for (const k of h.keys) { if (seen.has(k)) bad.push(k); else seen.add(k) }
  return bad
}
