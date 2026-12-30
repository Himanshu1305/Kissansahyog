// Builds message.txt from a model of already-computed facts, applies the size caps and the lint.
import { S, fmt } from '../strings.hi.js'
import { strings } from '../../../src/lib/i18n/strings.js'
import { neutralSky } from './weatherLine.js'
import { BANNED, BANNED_EN, RE_JI } from './lintWords.js'
import { divisionWeather } from './division.js'
import { buildLink } from './links.js'
import { DEADLINE, reminderLine } from './lead.js'
import { compose as composeLegacy } from './composeLegacy.js'
import { sharedKeys, doubledPrices } from './printed.js'
import { weekday, addDays } from './ist.js'

// The KVK Sagar number is the site's own constant (src/lib/i18n/strings.js res_card_offices_1); never retyped here.
export const KVK_PHONE = (strings.res_card_offices_1.hi.match(/\d{5}-\d{6}/) || [''])[0]

export const TARGET_CHARS = 1100
export const HARD_CHARS = 1400

const epochDays = (iso) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000)
const dateLabel = (iso) => fmt(S.dataDateLabel, { d: Number(iso.slice(8)), m: S.months[Number(iso.slice(5, 7)) - 1] })
const rupees = (n) => Math.round(Number(n)).toLocaleString('en-IN')

export function tithiLine(t) {
  if (!t) return null
  if (t.n === 15) return S.tithiPoornima
  if (t.n === 30) return S.tithiAmavasya
  const vars = { paksha: t.paksha === 'shukla' ? S.pakshaShukla : S.pakshaKrishna, tithi: S.tithiNames[t.idx] }
  return fmt(t.idx === 10 ? S.tithiBold : S.tithi, vars)
}

// Batch 17D: the tithi as it reads on the date line ("कृष्ण पक्ष पंचमी"; bold for एकादशी, पूर्णिमा, अमावस्या)
export function tithiShort(t) {
  if (!t) return null
  if (t.n === 15) return `*${S.tithiNames[14]}*`
  if (t.n === 30) return `*${S.tithiNames[15]}*`
  const vars = { paksha: t.paksha === 'shukla' ? S.pakshaShukla : S.pakshaKrishna, tithi: S.tithiNames[t.idx] }
  return fmt(t.idx === 10 ? S.tithiShortBold : S.tithiShort, vars)
}

// "📅 शनिवार, 31 अक्टूबर · कृष्ण पक्ष पंचमी": the IST date of the post, weekday and month words from strings.hi.js (the same lists the voice uses)
export function dateLine(iso, tithi) {
  const d = new Date(`${iso}T00:00:00Z`)
  const base = fmt(S.dateLine, { day: S.weekdays[d.getUTCDay()], d: d.getUTCDate(), m: S.months[d.getUTCMonth()] })
  const tl = tithiShort(tithi)
  return tl ? `${base}${S.dateTithiSep}${tl}` : base
}

export function pickBlessing(lines, date, draft) {
  const ok = (lines || []).filter((l) => l.reviewed === true || draft)
  return ok.length ? ok[epochDays(date) % ok.length] : null
}

// Batch 18: the six-district section. items = buildDistrictSummaries() output. One heading, one line per district (fixed order), one closing line.
export function districtBlock(items) {
  const lines = [S.districtHeading]
  for (const it of items) {
    if (!it.available) { lines.push(fmt(S.districtLineNone, { name: it.nameHi })); continue }
    const soon = RAINY.includes(it.next2) ? S.districtSoon : ''
    lines.push(fmt(S.districtLine, { sym: S.districtSym[it.today.level], name: it.nameHi, tmin: it.today.tmin, tmax: it.today.tmax, word: S.districtWord[it.today.level], soon }))
  }
  lines.push(S.districtClosing)
  return lines.join('\n')
}
const RAINY = ['light', 'moderate', 'heavy']

// The tithi is on the date line only on Ekadashi, Purnima, Amavasya and on a verified festival day.
export const showTithi = (tithi, festival) => !!tithi && (!!festival || tithi.n === 15 || tithi.n === 30 || tithi.idx === 10)

// Batch 31F: the rain part of the weather line (the message and the voice). Rain too small to matter is said to be so, with no amount.
export function rainText(d) {
  if (d.rainDay == null) return S.divisionDry
  if (!d.rainReal) return d.rainDay === 0 ? S.divisionMinorToday : S.divisionMinorTomorrow
  return fmt(d.rainDay === 0 ? S.divisionRainToday : S.divisionRainTomorrow, { word: S.districtWord[d.level], mm: Math.max(1, Math.round(d.mm || 1)) })
}

// Batch 31 (Part W): the expert block. It is always there: the real weather in one line, one risk, what to do, and what not to do.
export function weatherBlock(model, opts = {}) {
  const d = divisionWeather(model)
  const a = model.advice || null
  const lines = [S.adviceHeading]
  if (!d) lines.push(S.adviceFallback)
  else {
    const sky = d.code == null ? null : S.sky[neutralSky(d.code)]
    const temp = fmt(sky ? S.divisionLine : S.divisionTemp, { sky, tmin: d.tmin, tmax: d.tmax })
    const rain = rainText(d)
    lines.push(fmt(S.divisionSentence, { temp, rain }))
    if (d.coldest) lines.push(fmt(S.divisionColdest, { name: d.coldest.nameHi, tmin: d.coldest.tmin }))
  }
  if (a && a.risk && a.ruleId !== 'calm') { // Batch 31F: a calm day prints the weather facts only, no filler sentence
    if (a.reminder) lines.push(fmt(S.adviceRemember, { text: a.risk }))
    else {
      lines.push(fmt(S.adviceRisk, { text: a.risk }))
      if (a.do) lines.push(fmt(S.adviceDo, { text: a.do }))
      if (a.dont && opts.dont !== false) lines.push(fmt(S.adviceDont, { text: a.dont }))
      if (a.also && opts.also !== false) lines.push(fmt(S.adviceAlso, { text: a.also.risk }))
    }
  }
  for (const e of model.expert || []) {
    lines.push(e.text_hi)
    lines.push(fmt(S.expertSource, { who: e.who }))
  }
  return lines.join('\n')
}

export function themeBlock(model) {
  const lead = model.lead
  if (lead && lead.type !== 'theme') return [S.leadTitle, ...lead.text_lines].join('\n')
  return model.theme ? [model.theme.title, ...model.theme.lines].join('\n') : null
}

// Batch 31F: the crops of the price box, one list for the message, the voice and the card. A crop the mandi-move lead already prices is
// not printed again. On a Sunday the change shown is the week's (the recap block no longer repeats the prices). Each row has its own date.
export function boxRows(model, crops = 3, fourth = false) {
  const m = model.mandi
  if (!m || !m.shown.length) return []
  const led = model.lead?.type === 'mandi' ? String(model.lead.items?.[0]?.id || '').replace(/^mandi:/, '') : null
  const sunday = weekday(model.date) === 0
  const list = [...m.shown, ...(m.extra || [])].filter((c) => c.crop.en !== led)
  const picked = list.slice(0, crops)
  // a fourth crop only when asked for (compose() asks when there is room)
  if (fourth && m.fourth && m.fourth.crop.en !== led && !picked.some((c) => c.crop.en === m.fourth.crop.en)) picked.push(m.fourth)
  // Batch 31F: the full box (mandi counts, changes) only when every row is yesterday's; anything older is the short form, without changes
  const full = picked.every((c) => c.date === addDays(model.date, -1))
  return picked.map((c) => {
    const week = sunday && full && c.weekDelta != null
    return { ...c, week, move: !full ? null : week ? c.weekDelta : c.delta }
  })
}

// the newest day among the rows of the box, and whether rows older than it have to carry their own date
export function boxDates(model, rows) {
  const newest = rows.map((c) => c.date).sort().at(-1)
  const mixed = rows.some((c) => c.date !== newest)
  return { newest, mixed, full: !mixed && newest === addDays(model.date, -1) }
}

const boxChange = (c) => (c.move == null ? '' : c.move === 0 ? (c.week ? S.boxWeekSame : S.boxSame)
  : fmt(c.week ? S.boxWeekChange : S.boxChange, { arrow: c.move > 0 ? S.mandiArrowUp : S.mandiArrowDown, delta: rupees(Math.abs(c.move)) }))

export function mandiBox(model, opts = {}) {
  const rows = boxRows(model, opts.crops ?? 3, !!opts.fourth)
  if (!rows.length) return S.mandiNone
  const { newest, full } = boxDates(model, rows)
  // Batch 31F: the short form: one line, no arrows, no mandi counts; a crop older than the heading says its own date
  if (!full) {
    const head = fmt(newest === addDays(model.date, -1) ? S.boxHeader : S.boxHeaderOld, { date: dateLabel(newest) })
    return `${head}: ${rows.map((c) => fmt(c.date < newest ? S.boxOldDated : S.boxOldItem, { crop: c.name, price: rupees(c.price), date: dateLabel(c.date) })).join(' · ')}`
  }
  const out = [fmt(S.boxHeader, { date: dateLabel(newest) })]
  for (const c of rows) out.push(fmt(S.boxLine, { crop: c.name, price: rupees(c.price), n: c.nMandis, change: boxChange(c) }))
  return out.join('\n')
}

// What the theme block is about decides the ONE link. -> { key, lead, path }
export function linkFor(model) {
  const lead = model.lead
  if (lead && lead.type !== 'theme') return { key: lead.linkPath || lead.linkKey, lead: lead.type }
  const t = model.theme
  if (t) return { key: t.linkPath || t.linkKey, lead: t.kind }
  return { key: 'weather', lead: 'weather' }
}

export function render(model, opts) {
  const blocks = []
  const head = [S.greeting, dateLine(model.date, showTithi(model.tithi, model.festival) ? model.tithi : null)]
  if (model.specialDay) head.push(model.specialDay.greet_hi) // Batch 31NY: never dropped for length
  if (model.festival) head.push(fmt(S.festival, { name: model.festival.name_hi }))
  if (model.pollYesterday) head.push(model.pollYesterday.label ? fmt(S.pollYesterday, { pct: model.pollYesterday.pct, answer: model.pollYesterday.label }) : fmt(S.pollYesterdayShort, { pct: model.pollYesterday.pct }))
  blocks.push(head.join('\n'))
  blocks.push(weatherBlock(model, opts))
  const reminders = (model.reminders || []).slice(0, opts.reminders ?? DEADLINE.maxReminders).map(reminderLine)
  const tb = [themeBlock(model), ...reminders].filter(Boolean).join('\n') // the reminder sits directly below the theme block
  if (tb) blocks.push(tb)
  if (model.mela && opts.mela !== false) blocks.push(model.mela.lines.join('\n')) // the 7-day / 1-day fair reminder
  if (opts.second && model.second?.lines.length) blocks.push(model.second.lines.join('\n')) // Batch 31C
  if (opts.cropLine && model.cropLine) blocks.push([S.cropLineHeading, model.cropLine.text_hi].join('\n'))
  blocks.push(mandiBox(model, opts))
  const link = linkFor(model)
  const foot = [fmt(S.linkLine, { url: buildLink({ ...link, date: model.date }) })]
  if (opts.teaser && model.teaser) foot.push(fmt(S.teaser, { text: model.teaser }))
  if (model.pollQuestion) foot.push(fmt(S.pollQuestion, { question: model.pollQuestion }), S.pollBelow)
  blocks.push(foot.join('\n'))
  return blocks.join('\n\n')
}

// Drop order when over the hard limit (B1): the second block, the crop-stage line, the teaser, the 3rd mandi line, the "do not" line;
// then the fair reminder, and the deadline reminder line LAST (it is the most urgent).
export const DROP_STEPS = ['second', 'cropLine', 'teaser', 'crop3', 'dont']
export function compose(model) {
  if (model.legacy) return composeLegacy(model) // MORNING_CONTENT=off: the whole post as it was before Batch 31
  const opts = { second: true, cropLine: true, teaser: true, crops: 3, fourth: true, dont: true, also: true, reminders: DEADLINE.maxReminders }
  const dropped = []
  let text = render(model, opts)
  if (text.length > TARGET_CHARS) { opts.fourth = false; text = render(model, opts) } // the fourth crop only fills spare room
  for (const step of DROP_STEPS) {
    if (text.length <= HARD_CHARS) break
    if (step === 'crop3') opts.crops = 2
    else if (step === 'dont') { opts.dont = false; opts.also = false }
    else opts[step] = false
    dropped.push(step)
    text = render(model, opts)
  }
  if (text.length > HARD_CHARS && model.mela) { // the fair reminder is the last thing to go
    opts.mela = false
    dropped.push('mela')
    text = render(model, opts)
  }
  while (text.length > HARD_CHARS && Math.min(opts.reminders, (model.reminders || []).length) > 0) {
    opts.reminders = Math.min(opts.reminders, model.reminders.length) - 1 // the further date goes first
    dropped.push('reminder')
    text = render(model, opts)
  }
  return { text, chars: text.length, dropped, opts, overTarget: text.length > TARGET_CHARS, overHard: text.length > HARD_CHARS }
}

// ---- lint. Returns the list of violations; the CLI and the tests fail on any.
const ALLOWED = [S.rujhanDisclaimer, S.kahawatNotForecast] // fixed sentences that contain a word of the banned list
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const DOSE = new RegExp(`\\d\\s*(?:${S.doseUnits.map(esc).join('|')})(?![A-Za-z\\u0900-\\u097f])`, 'i')
// the words alone (also used on a manual lead before it is accepted)
export function lintWords(text, { warning = false, expert = false } = {}) {
  const bad = []
  let t = String(text)
  for (const a of ALLOWED) t = t.split(a).join('')
  for (const w of BANNED) if (t.includes(w)) bad.push(`banned phrase: ${w}`)
  for (const r of BANNED_EN) if (r.test(t)) bad.push(`banned phrase: ${r}`)
  if (RE_JI.test(t)) bad.push('standalone ji')
  const low = t.toLowerCase()
  for (const w of S.bestPriceWords) if (low.includes(w.toLowerCase())) bad.push(`best-price wording: ${w}`)
  if (!warning) for (const w of S.imdWords) if (t.replace(/kissansahyog\.com\S*/g, '').includes(w)) bad.push(`IMD named without an official warning: ${w}`)
  for (const w of S.chemicalWords) if (low.includes(w.toLowerCase())) bad.push(`chemical name: ${w}`)
  if (DOSE.test(t)) bad.push('a dose or quantity')
  if (!expert && t.includes(S.expertPhrase)) bad.push('expert-review phrase without an expert record')
  return bad
}

// Batch 31F: the sentences that carried no fact. They are listed so they can never come back.
export function fillerLines(text) {
  return S.fillerLines.filter((t) => text.includes(t)).map((t) => `filler line: ${t}`)
}

export function lint(text, opts = {}) {
  const legacy = !text.includes('utm_source=') // the kill-switch post keeps its old shape and old rules
  const bad = lintWords(text, opts).filter((b) => !legacy || /^(banned phrase|standalone ji)/.test(b))
  const links = text.match(/kissansahyog\.com\/?[^\s]*/g) || []
  if (!legacy && links.length > 1) bad.push(`more than one link (${links.length})`)
  const first = text.split('\n')[0]
  if (first !== S.greeting) bad.push('greeting is not the exact required text')
  if (/\b0?\d{10}\b|\b[6-9]\d{9}\b/.test(text.replace(KVK_PHONE, ''))) bad.push('phone number other than the KVK constant')
  const limit = legacy ? 1500 : HARD_CHARS
  if (text.length > limit) bad.push(`over hard limit (${text.length} > ${limit})`)
  bad.push(...sharedKeys(opts.blocks)) // Batch 31D: nothing is printed twice
  if (!legacy) bad.push(...fillerLines(text), ...doubledPrices(text).map((p) => `price printed twice: ${p}`)) // Batch 31F
  return bad
}
