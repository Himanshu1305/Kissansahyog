// Batch 31 (Part B2) - what leads the post. First match wins: 0 manual lead, 1 official warning, 2 scheme deadline, then (Batch 31NY,
// only on a special day that has one) the new year first tasks, 3 real mandi move, 4 the weekday theme. Pure: everything comes in through the model; the reason log goes to report.txt.
import { S, fmt } from '../strings.hi.js'
import { daysBetween } from './ist.js'
import { hasStaleDeadline, approvalExpired } from './freshness.js'
import { ok, schemeLines } from './themes.js'

export const MOVE = { pct: 3, rupees: 75, minCommon: 3 }
// A scheme deadline LEADS only on these days-left; on the other days of the window it is one reminder line under the day's block.
export const DEADLINE = { leadDays: [14, 7, 5, 3, 2, 1, 0], windowDays: 14, maxReminders: 2 }
export const MANUAL_MAX_LINES = 3
export const NEW_YEAR = { min: 2, max: 3 }
const ROUTES = ['/', '/mausam', '/msp', '/yojana', '/kisan-mela', '/sawaal', '/browse', '/pashupalan', '/post']

const human = (iso) => fmt(S.dataDateLabel, { d: Number(iso.slice(8)), m: S.months[Number(iso.slice(5, 7)) - 1] })
const money = (n) => Math.round(n).toLocaleString('en-IN')
const internal = (link) => typeof link === 'string' && /^\/[a-z0-9\-/]*$/.test(link) && ROUTES.some((r) => r === link || (r !== '/' && link.startsWith(`${r}/`)))

// -> { lines, link } or { error }
export function checkManual(entry, lintText) {
  if (entry.reviewed !== true) return { error: 'reviewed is not true' }
  const lines = String(entry.text_hi || '').split('\n').map((l) => l.trim()).filter(Boolean)
  if (!lines.length) return { error: 'no text_hi' }
  if (lines.length > MANUAL_MAX_LINES) return { error: `text_hi has ${lines.length} lines (at most ${MANUAL_MAX_LINES})` }
  if (!internal(entry.link)) return { error: 'link is not an internal route' }
  if (!String(entry.source_name || '').trim()) return { error: 'no source_name' }
  const bad = lintText ? lintText(lines.join('\n')) : []
  if (bad.length) return { error: `lint: ${bad.join(', ')}` }
  return { lines: [...lines, fmt(S.leadSource, { source: entry.source_name })], link: entry.link }
}

export function mandiMove(mandi) {
  const hits = (mandi?.shown || []).filter((c) => c.delta != null && c.common >= MOVE.minCommon && Math.abs(c.delta) >= MOVE.rupees && Math.abs(c.pct) >= MOVE.pct)
  hits.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))
  return hits[0] || null
}

// Batch 31NY: the records a special day names, only verified ones with news and an action whose window covers the day
function newYearRecords(model) {
  const ids = model.specialDay?.lead?.scheme_ids || []
  return ids.map((id) => (model.schemes || []).find((s) => s.id === id))
    .filter((s) => s && s.news_hi && s.action_hi && ok(s, model.date, false) && (!s.deadline || s.deadline >= model.date))
    .slice(0, NEW_YEAR.max)
    .map((s) => ({ id: s.id, source: s.source_name, lines: schemeLines(s) }))
}
const newYearText = (title, records) => ({ text_lines: [title, ...records.flatMap((r) => r.lines)], title, records, items: records.map(({ id, source }) => ({ id, source })) })
// -> the lead with its last record left out, or null when it may not get shorter
export function trimNewYear(lead) {
  if (lead.records.length <= NEW_YEAR.min) return null
  return { ...lead, ...newYearText(lead.title, lead.records.slice(0, -1)) }
}

// verified scheme dates from today to DEADLINE.windowDays away, the nearest first
function openDeadlines(model) {
  return (model.schemes || [])
    .filter((s) => (s.verified === true || s.reviewed === true) && s.deadline && !approvalExpired(s, model.date) && !hasStaleDeadline(s, model.date))
    .map((s) => ({ s, days: daysBetween(model.date, s.deadline) }))
    .filter(({ days }) => days >= 0 && days <= DEADLINE.windowDays)
    .sort((a, b) => a.days - b.days || (a.s.id < b.s.id ? -1 : 1))
}

const headFor = (title, days) => fmt(days === 0 ? S.leadDeadlineLast : days === 1 ? S.leadDeadlineOne : S.leadDeadlineFirst, { title, days })
export const reminderLine = ({ title, date, days }) => fmt(days === 0 ? S.reminderLast : days === 1 ? S.reminderOne : S.reminderDays, { title, date, days })

export function pickLead(model, { lintText = null } = {}) {
  const log = []
  const open = openDeadlines(model)
  // every open deadline that is not today's lead gets a reminder, also when a warning or a manual lead has taken the top place
  const done = (type, text_lines, linkKey, extra = {}) => {
    const reminders = open.filter(({ s }) => !(type === 'deadline' && s.id === extra.items[0].id))
      .slice(0, DEADLINE.maxReminders)
      .map(({ s, days }) => ({ id: s.id, title: s.title_hi, date: human(s.deadline), days, source: s.source_name }))
    for (const r of reminders) log.push(`deadline reminder: ${r.id} in ${r.days} days`)
    return { type, text_lines, linkKey, reasonLog: log, reminders, ...extra }
  }

  const manual = (model.manualLeads || []).filter((m) => m.date === model.date)
  for (const m of manual) {
    const c = checkManual(m, lintText)
    if (c.error) { log.push(`manual lead REJECTED: ${c.error}`); continue }
    log.push(`manual lead used (${m.source_name})`)
    return done('manual', c.lines, 'manual', { linkPath: c.link, items: [{ id: m.id || `manual-${m.date}`, source: m.source_name }] })
  }
  if (!manual.length) log.push('manual lead: none for today')

  const w = model.officialWarning
  if (w && w.text_hi) {
    log.push(`official warning used (${w.source_name || 'no source named'})`)
    return done('warning', [S.leadWarningHead, S.leadWarningNote], 'weather', { items: [{ id: w.id || 'official-warning', source: w.source_name || 'supplied warning' }] })
  }
  log.push('official warning: none supplied')

  const due = open.filter(({ days }) => DEADLINE.leadDays.includes(days))
  if (due.length) {
    const { s, days } = due[0]
    log.push(`deadline: ${s.id} in ${days} days`)
    const lines = [headFor(s.title_hi, days)]
    // Batch 31F: the last days lead every day, so from 3 days left the who/where is ONE line that reads differently each day
    const where = s.howto?.where_hi
    if (days <= 3 && s.who_hi && where) lines.push(fmt(S.leadLineSource, { line: fmt(S.leadCountdown[days], { who: s.who_hi, where, date: human(s.deadline) }), source: s.source_name }))
    else {
      if (s.who_hi) lines.push(fmt(S.schemeWho, { who: s.who_hi }))
      lines.push(fmt(S.leadDeadlineDate, { date: human(s.deadline) }))
      if (where) lines.push(fmt(S.leadWhere, { where }))
      lines.push(fmt(S.leadSource, { source: s.source_name }))
    }
    return done('deadline', lines, 'scheme', { title: s.title_hi, items: [{ id: s.id, source: s.source_name }] })
  }
  log.push(`deadline: no verified scheme date ${DEADLINE.leadDays.join(', ')} days away`)

  const special = model.specialDay?.lead
  if (special) {
    const records = newYearRecords(model)
    if (records.length >= NEW_YEAR.min) {
      log.push(`new year lead: ${records.map((r) => r.id).join(', ')}`)
      const { text_lines, ...extra } = newYearText(special.title_hi, records)
      return done('newyear', text_lines, 'scheme', extra)
    }
    log.push(`new year lead: only ${records.length} record(s) qualify, not built`)
  }

  // Batch 31F: an old price move is not today's news, so only crops priced on the newest day, and only when that day is yesterday
  const move = mandiMove(!model.mandi || model.mandi.isYesterday === false ? null : { shown: model.mandi.shown.filter((c) => !model.mandi.date || c.date === model.mandi.date) })
  if (move) {
    log.push(`mandi move: ${move.crop.en} ${move.delta > 0 ? '+' : '-'}${Math.abs(move.delta)} (${move.pct.toFixed(1)}%) over ${move.common} common markets`)
    return done('mandi', [fmt(S.leadMove, { crop: move.name, from: money(move.prevPrice), to: money(move.prevPrice + move.delta) }), fmt(S.leadMoveBasis, { n: move.common }), S.leadMoveNote], 'mandi', { items: [{ id: `mandi:${move.crop.en}`, source: 'mandi_prices (government feed)' }] })
  }
  log.push(`mandi move: none of at least ${MOVE.pct}% and Rs ${MOVE.rupees} over ${MOVE.minCommon}+ common markets`)
  return done('theme', [], null)
}
