// Builds message.txt from a model of already-computed facts, applies the size caps and the lint.
import { S, fmt } from '../strings.hi.js'
import { strings } from '../../../src/lib/i18n/strings.js'
import { mspFor, procurementFor, seasonShort } from './msp.js'
import { trendHeadline } from './mandi.js'
import { neutralSky } from './weatherLine.js'
import { BANNED, BANNED_EN, RE_JI } from './lintWords.js'
import { divisionWeather } from './division.js'
import { buildLink } from './links.js'
import { compose as composeLegacy } from './composeLegacy.js'

// The KVK Sagar number is the site's own constant (src/lib/i18n/strings.js res_card_offices_1); never retyped here.
export const KVK_PHONE = (strings.res_card_offices_1.hi.match(/\d{5}-\d{6}/) || [''])[0]

export const TARGET_CHARS = 1200
export const HARD_CHARS = 1500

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

function mandiLines(model, opts) {
  const m = model.mandi
  if (!m || !m.shown.length) return { text: S.mandiNone, msp: [], belowAny: false }
  const header = m.isYesterday ? S.mandiHeader : fmt(S.mandiHeaderOld, { date: dateLabel(m.date) })
  const shown = m.shown.slice(0, opts.crops)
  const out = [header]
  const msp = []
  let belowAny = false, procLines = [], best = null
  for (const [i, it] of shown.entries()) {
    const arrow = it.delta == null ? '' : it.delta > 0 ? S.mandiArrowUp : it.delta < 0 ? S.mandiArrowDown : S.mandiArrowFlat
    const delta = it.delta == null || it.delta === 0 ? '' : `₹${rupees(Math.abs(it.delta))}`
    out.push(fmt(S.mandiLine, { crop: it.name, price: rupees(it.price), arrow, delta }).replace(/ +$/, ''))
    if (i === 0 && it.best) best = fmt(S.mandiBest, { crop: it.name, market: it.best.market, price: rupees(it.best.price) })
    // Batch 17D: the MSP gap of this crop goes right under its price (one entry per crop)
    const ref = mspFor(it.crop.mandi_en, it.crop.season, m.date, model.mspEntries)
    if (!ref) continue
    const gap = it.price - ref.msp
    if (gap < 0) {
      belowAny = true
      const w = procurementFor(it.crop.mandi_en, m.date, model.procurement)
      if (w) procLines.push(fmt(S.procurementActive, { details: w.details_hi || fmt(S.procurementUntil, { crop: it.name, date: dateLabel(w.end) }) }))
    }
    const line = fmt(gap < 0 ? S.mspBelow : gap > 0 ? S.mspAbove : S.mspAt, { season: seasonShort(ref.label), gap: rupees(Math.abs(gap)) })
    msp.push(line); out.push(line)
  }
  if (best) out.push(best)
  if (procLines.length) out.push(...procLines.map((l) => S.noteMark + l))
  else if (belowAny) out.push(S.noteMark + fmt(S.procurementAsk, { phone: KVK_PHONE }))
  return { text: out.join('\n'), msp, belowAny }
}

function rujhanBlock(model) {
  const m = model.mandi
  if (!m || !m.shown.length) return null
  const top = trendHeadline(m.shown)
  if (!top) return null
  const key = top.direction === 'up' ? S.rujhanUp : top.direction === 'down' ? S.rujhanDown : S.rujhanMixed
  const lines = [S.rujhanHeader, fmt(key, { crop: top.item.name })]
  lines.push(`_${S.rujhanDisclaimer}_`)
  return lines.join('\n')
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

// Batch 31: one block for the whole division. A district is named only when the minimums differ by 4 degrees or more;
// "pala" only as a risk at 4 degrees or below; "IMD" never appears unless a real official warning text was supplied.
export function weatherBlock(model) {
  const d = divisionWeather(model)
  const warning = model.officialWarning || null
  if (!d && !warning) return null
  const lines = [S.divisionHeading]
  if (warning) lines.push(fmt(S.officialWarningLine, { text: warning.text_hi }))
  if (d) {
    const sky = d.code == null ? null : S.sky[neutralSky(d.code)]
    const temp = fmt(sky ? S.divisionLine : S.divisionTemp, { sky, tmin: d.tmin, tmax: d.tmax })
    const rain = d.rainDay == null ? S.divisionDry
      : fmt(d.rainDay === 0 ? S.divisionRainToday : S.divisionRainTomorrow, { word: S.districtWord[d.level], mm: Math.max(1, Math.round(d.mm || 1)) })
    lines.push(fmt(S.divisionSentence, { temp, rain }))
    if (d.coldest) lines.push(fmt(S.divisionColdest, { name: d.coldest.nameHi, tmin: d.coldest.tmin }))
    if (d.pala) lines.push(fmt(S.palaLine, { tmin: d.tmin }))
  }
  return lines.join('\n')
}

// Batch 31: what leads the post decides the ONE link. -> { key, lead }
export function linkFor(model) {
  const d = divisionWeather(model)
  if (model.officialWarning || (d && d.pala)) return { key: 'weather', lead: 'weather' }
  const slot = model.slot
  if (slot && slot.linkKey) return { key: slot.linkKey, lead: slot.lead || slot.linkKey }
  if (model.mela) return { key: 'mela', lead: 'mela' }
  if (model.mandi && model.mandi.shown.length) return { key: 'mandi', lead: 'mandi' }
  return { key: 'weather', lead: 'weather' }
}

export function render(model, opts) {
  const blocks = []
  const head = [S.greeting, dateLine(model.date, model.tithi)]
  if (model.festival) head.push(fmt(S.festival, { name: model.festival.name_hi }))
  if (model.blessing) head.push(`_${model.blessing.text_hi}_`)
  if (model.pollYesterday) head.push(model.pollYesterday.label ? fmt(S.pollYesterday, { pct: model.pollYesterday.pct, answer: model.pollYesterday.label }) : fmt(S.pollYesterdayShort, { pct: model.pollYesterday.pct }))
  blocks.push(head.join('\n'))

  const wb = weatherBlock(model)
  if (wb) blocks.push(wb)
  const tasks = (model.tasks || []).slice(0, opts.tasks)
  if (tasks.length) blocks.push([S.workHeader, ...tasks.map((t, i) => fmt(S.workItem, { n: i + 1, text: t }))].join('\n'))

  blocks.push(mandiLines(model, opts).text)
  if (opts.rujhan) { const r = rujhanBlock(model); if (r) blocks.push(r) }
  if (opts.slot && model.slot) blocks.push(model.slot.lines.join('\n'))
  if (opts.mela && model.mela) blocks.push(model.mela.lines.join('\n')) // Batch 31: only the 7-day / 1-day fair reminder
  const link = linkFor(model)
  blocks.push([fmt(S.linkLine, { url: buildLink({ ...link, date: model.date }) }), S.closing1].join('\n'))
  return blocks.join('\n\n')
}

// Drop order when over the hard limit: rotating slot, next-two-days weather line, bhav ka rujhan, third task, fourth crop (then, Batch 24, the fair section LAST: the founder wants it kept).
export const DROP_STEPS = ['slot', 'rujhan', 'task3', 'crop4']
export const LAST_STEP = 'mela' // Batch 24: dropped after every step above (DROP_STEPS itself is unchanged)
export function compose(model) {
  if (model.legacy) return composeLegacy(model) // MORNING_CONTENT=off: the whole post as it was before Batch 31
  const opts = { slot: true, rujhan: true, tasks: 3, crops: 4, mela: true }
  const dropped = []
  let text = render(model, opts)
  for (const step of [...DROP_STEPS, ...(model.mela ? [LAST_STEP] : [])]) {
    if (text.length <= HARD_CHARS) break
    if (step === 'slot') opts.slot = false
    else if (step === 'rujhan') opts.rujhan = false
    else if (step === 'task3') opts.tasks = 2
    else if (step === 'crop4') opts.crops = 3
    else if (step === 'mela') opts.mela = false
    dropped.push(step)
    text = render(model, opts)
  }
  return { text, chars: text.length, dropped, opts, overTarget: text.length > TARGET_CHARS, overHard: text.length > HARD_CHARS }
}

// ---- lint (section 6). Returns the list of violations; the CLI and the tests fail on any.
const DISCLAIMER = S.rujhanDisclaimer
export function lint(text) {
  const bad = []
  const t = text.split(DISCLAIMER).join('') // the fixed disclaimer is explicitly allowed
  for (const w of BANNED) if (t.includes(w)) bad.push(`banned phrase: ${w}`)
  for (const r of BANNED_EN) if (r.test(t)) bad.push(`banned phrase: ${r}`)
  if (RE_JI.test(t)) bad.push('standalone ji')
  const links = text.match(/kissansahyog\.com\/?[^\s]*/g) || []
  // the one-link rule is for the Batch 31 post (tagged links); the kill-switch post keeps its old shape
  if (text.includes('utm_source=') && links.length > 1) bad.push(`more than one link (${links.length})`)
  const first = text.split('\n')[0]
  if (first !== S.greeting) bad.push('greeting is not the exact required text')
  if (/\b0?\d{10}\b|\b[6-9]\d{9}\b/.test(text.replace(KVK_PHONE, ''))) bad.push('phone number other than the KVK constant')
  if (text.length > HARD_CHARS) bad.push(`over hard limit (${text.length} > ${HARD_CHARS})`)
  return bad
}
