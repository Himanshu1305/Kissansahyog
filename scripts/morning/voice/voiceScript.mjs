// Batch 17A - the spoken Hindi script, built from the SAME model the written message uses (same data-date rules, same
// reviewed/verified gates). Deterministic, no AI. Output is plain Devanagari words with only । , ! ? as marks.
import { createHash } from 'node:crypto'
import { S, fmt } from '../strings.hi.js'
import { weatherPhrase } from '../lib/weatherLine.js'
import { divisionWeather } from '../lib/division.js'
import { rainText, boxRows, boxDates } from '../lib/compose.js'
import { addDays } from '../lib/ist.js'
import { levelIndex } from '../../../src/lib/weather/rainVerdict.js'
import { toHindiWords, rupeesPerQuintal, rupees, degrees, percent, dayMonth, weekdayDate } from './hindiNumber.mjs'

export const VOICE_TARGET = [450, 750]
export const VOICE_HARD_MAX = 900

const LETTERS = { A: 'ए', B: 'बी', C: 'सी', D: 'डी', E: 'ई', F: 'एफ', G: 'जी', H: 'एच', I: 'आई', J: 'जे', K: 'के', L: 'एल', M: 'एम', N: 'एन', O: 'ओ', P: 'पी', Q: 'क्यू', R: 'आर', S: 'एस', T: 'टी', U: 'यू', V: 'वी', W: 'डब्ल्यू', X: 'एक्स', Y: 'वाई', Z: 'ज़ेड' }
// longest first; applied before the generic clean-up
const PRONOUNCE = [
  ['kissansahyog.com', 'किसान सहयोग डॉट कॉम'],
  S.voiceMillimetre,
  ['पीएम-किसान', 'पी एम किसान'],
  ['ई-केवाईसी', 'ई के वाई सी'],
  ['MSP', 'एम एस पी'],
  ['KVK', 'के वी के'],
]

function safeWords(d) {
  const n = Number(String(d).replace(/,/g, ''))
  return Number.isInteger(n) && n >= 0 && n <= 99999 ? toHindiWords(n) : ' '
}

// Anything left that a voice would misread: digits, symbols, Latin letters, emojis. Never throws.
export function speakable(text) {
  let t = String(text ?? '').normalize('NFC')
  for (const [from, to] of PRONOUNCE) t = t.split(from).join(to)
  t = t.replace(/(\d+)\.(\d+)/g, (_, a, b) => ` ${safeWords(a)} ${S.voiceDecimal} ${[...b].map(safeWords).join(' ')} `) // Batch 31F: 7.5 is not "seven five"
    .replace(/₹\s*(\d[\d,]*)/g, (_, d) => ` ${safeWords(d)} रुपये `)
    .replace(/(\d[\d,]*)\s*%/g, (_, d) => ` ${safeWords(d)} प्रतिशत `)
    .replace(/\d[\d,]*/g, (d) => ` ${safeWords(d)} `)
    .replace(/[A-Za-z]/g, (c) => ` ${LETTERS[c.toUpperCase()]} `)
    .replace(/[‌‍]/g, '')
    .replace(/[^ऀ-ॣ।\s,!?]/g, ' ')   // keeps Devanagari letters and marks, danda, space, comma, ! ?
    .replace(/\s+([।,!?])/g, '$1')
    .replace(/\s+/g, ' ')
  return t.trim()
}

// Batch 17B: the weather sentence comes from the same one-sentence builder as the card and the message (style 'voice').
function weatherSentences(model) {
  const w = model.weather
  if (!w || !model.verdict) return { text: [], usedTask: null }
  const d = w.days[0]
  const phrase = weatherPhrase(model.verdict, d.code, 'voice')
  const out = [`${phrase.text}। दिन में तापमान ${degrees(d.tmax)} तक जाएगा।`]
  const hint = (model.tasks || []).find((t) => t.includes('छिड़काव'))
  if (hint) out.push(`${hint}।`)
  if (!model.legacy && divisionWeather(model)?.pala) out.push(S.voicePala)
  return { text: out, usedTask: hint || null }
}

function mandiSentences(m, crops) {
  if (!m || !m.shown.length || !crops) return []
  const head = m.isYesterday ? 'अब कल का मंडी भाव सुनिए।' : `अब ${dayMonth(m.date)} का मंडी भाव सुनिए।`
  // three different sentence shapes, so the endings and connectors do not repeat
  const SHAPES = [
    (n, p, d, up) => `सबसे पहले ${n}, भाव ${p} रहा${d ? `, जो ${d} ${up ? 'ऊपर' : 'नीचे'} है` : ''}`,
    (n, p, d, up) => `${n} की बात करें तो भाव ${p} है${d ? `, यानी ${d} की ${up ? 'तेज़ी' : 'गिरावट'}` : ''}`,
    (n, p, d, up) => `और ${n} का भाव ${p} दर्ज हुआ${d ? `, ${d} की ${up ? 'बढ़त' : 'कमी'} के साथ` : ''}`,
  ]
  const lines = m.shown.slice(0, crops).map((it, i) => `${SHAPES[i % 3](it.name, rupeesPerQuintal(it.price), it.delta ? rupees(Math.abs(it.delta)) : '', it.delta > 0)}।`)
  return [head, ...lines]
}

// ONE item: a scheme (only when the rotating slot is a reviewed/verified scheme) or the first work task not already spoken.
function itemSentence(model, usedTask) {
  const slot = model.slot
  if (slot && slot.kind === 'scheme' && slot.scheme) return `आज की योजना है ${slot.scheme.title_hi}, ${slot.scheme.who_hi}।`
  const task = (model.tasks || []).find((t) => t !== usedTask)
  return task ? `आज के लिए एक ज़रूरी बात, ${task}।` : null
}

export const CLOSING = 'पूरी जानकारी, किसान सहयोग डॉट कॉम पर। जय किसान!'

// Batch 18 (P3): ONE sentence about the districts, or null. Names only the districts with light rain or more today or tomorrow (up to three, then "और अन्य ज़िलों");
// if there is none, a "no rain today anywhere" sentence ONLY when all six districts are available. Unavailable districts are never mentioned.
export function districtSentence(districts) {
  if (!Array.isArray(districts) || !districts.length) return null
  const wet = districts.filter((d) => d.available && (levelIndex(d.today.level) >= 2 || levelIndex(d.tomorrow || 'dry') >= 2))
  if (wet.length) {
    const names = wet.slice(0, 3).map((d) => d.nameHi)
    const list = wet.length > 3 ? `${names.join(', ')}${S.voiceDistrictAnd}${S.voiceDistrictOthers}` : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')}${S.voiceDistrictAnd}${names.at(-1)}`
    return `${S.voiceDistrictRain.replace('{names}', list)}।`
  }
  return districts.every((d) => d.available) ? `${S.voiceDistrictDry}।` : null
}
export const DISTRICT_VOICE_MAX_GROWTH = 0.12 // the district sentence may make the script at most 12 percent longer
export const DISTRICT_VOICE_MAX_CHARS = 765   // ... and never above this: at a conservative 17 characters a second that is 45 seconds (the 17E video follows the voice length)

// -> { text, chars, dropped: [string], sha256 }
// Batch 31: the new post - the weather advice (risk and action), then the theme block in full, then the prices with their date.
export const VOICE_NEW_TARGET = [450, 750] // Batch 31F: at most 750 characters, so the free voice stays under about 75 seconds
// a sentence that holds a web address is for reading, not for the ear
const noWebAddress = (line) => line.split(/(?<=[।?!])\s+/).filter((s) => !/[a-z0-9-]+\.(?:gov\.in|nic\.in|co\.in|com|in|org)\b/i.test(s)).join(' ')
function newScript(model) {
  const d = divisionWeather(model)
  const a = model.advice
  const wx = [] // Batch 31F: no block heading is spoken
  if (d) {
    wx.push(`${fmt(S.divisionTemp, { tmin: degrees(d.tmin), tmax: degrees(d.tmax) })}।`.replace(/\u00b0C?/g, ''))
    wx.push(`${rainText(d)}।`)
  }
  const dontLine = a && a.risk && !a.reminder && a.dont ? fmt(S.voiceDont, { text: a.dont }) : null
  if (a && a.risk && a.ruleId !== 'calm') {
    wx.push(fmt(S.voiceRisk, { text: a.risk }))
    if (!a.reminder && a.do) wx.push(fmt(S.voiceDo, { text: a.do }))
  }
  const lead = model.lead && model.lead.type !== 'theme' ? model.lead.text_lines : model.theme ? model.theme.lines : []
  // source names are for reading, not for the ear; a semicolon becomes a pause
  const sourceMark = fmt(S.slotSchemeSource, { source: '' }).trim()
  const clean = (lines) => lines.filter((l) => !l.startsWith(sourceMark)).map((l) => l.split(` ${sourceMark}`)[0]).map(noWebAddress).filter(Boolean).map((l) => (/[।?!]\s*$/.test(l) ? l : `${l}।`)).map((l) => l.replace(/;/g, ','))
  // Batch 31NY: the new year lead loses whole records, never half of one, and its app name is said as a word, not letter by letter
  const newYear = model.lead?.type === 'newyear'
  const block = newYear ? clean(lead).map((l) => l.split(S.voicePmKisanApp[0]).join(S.voicePmKisanApp[1])) : clean(lead)
  const cuts = newYear ? model.lead.records.slice(1).reverse().map((r) => clean(r.lines).length) : block.slice(1).map(() => 1)
  const crop = model.cropLine ? model.cropLine.text_hi : null
  const m = model.mandi
  // Batch 31F: the same rows as the price box: old prices are read without a change, a Sunday's change is the week's
  const change = (c) => (!c.move ? '' : `, ${fmt(c.week ? (c.move > 0 ? S.voiceWeekUp : S.voiceWeekDown) : (c.move > 0 ? S.voiceChangeUp : S.voiceChangeDown), { delta: rupees(Math.abs(c.move)) })}`)
  const prices = (n) => { const rows = boxRows(model, n); if (!rows.length) return []
    const { newest } = boxDates(model, rows)
    return [newest === addDays(model.date, -1) ? S.voicePricesYesterday : fmt(S.voicePrices, { date: dayMonth(newest) }),
      ...rows.map((c) => `${fmt(c.date < newest ? S.voicePriceDated : S.voicePrice, { crop: c.name, price: rupeesPerQuintal(c.price), date: dayMonth(c.date) })}${change(c)}।`)] }
  const opts = { dont: true, crop: true, crops: 3, block: block.length }
  const build = () => speakable([S.voiceHello, fmt(S.voiceToday, { date: weekdayDate(model.date) }), ...(model.specialDay ? [model.specialDay.voice_hi] : []), ...wx.map((l) => l.replace(/;/g, ',')), ...(opts.dont && dontLine ? [dontLine] : []),
    ...block.slice(0, opts.block), ...(opts.crop && crop ? [crop] : []), ...prices(opts.crops), CLOSING].join(' '))
  let text = build()
  const dropped = []
  const steps = [['crop-line', () => { opts.crop = false }], ['dont', () => { opts.dont = false }], ['crop3', () => { opts.crops = 2 }],
    ...cuts.map((n) => ['theme-line', () => { opts.block -= n }]), ['crop2', () => { opts.crops = 1 }]]
  for (const [step, apply] of steps) {
    if (text.length <= VOICE_NEW_TARGET[1]) break
    apply(); dropped.push(step); text = build()
  }
  return { text, chars: text.length, dropped, districtAdded: false, sha256: createHash('sha256').update(text, 'utf8').digest('hex') }
}

export function buildVoiceScript(model) {
  if (!model.legacy && model.advice) return newScript(model)
  const wx = weatherSentences(model)
  const item = itemSentence(model, wx.usedTask)
  const dist = districtSentence(model.districts)
  const build = (o) => {
    const parts = [`सीताराम किसान भाइयो! आज ${weekdayDate(model.date)} है।`]
    parts.push(...wx.text.slice(0, o.hint ? 2 : 1))
    if (o.dist && dist) parts.push(dist)
    parts.push(...mandiSentences(model.mandi, o.crops))
    if (o.item && item) parts.push(item)
    parts.push(CLOSING)
    return speakable(parts.join(' '))
  }
  const opts = { hint: true, crops: 3, item: true }
  const dropped = []
  let text = build(opts)
  const steps = [['crop3', () => { opts.crops = 2 }], ['hint', () => { opts.hint = false }], ['item', () => { opts.item = false }], ['crop2', () => { opts.crops = 1 }]]
  for (const [step, apply] of steps) {
    if (text.length <= VOICE_TARGET[1]) break
    apply(); dropped.push(step); text = build(opts)
  }
  // the district sentence is tried LAST on the finished (old) script and kept only if the script stays within +12 percent and the hard maximum; otherwise left out
  let districtAdded = false
  if (dist) {
    const withDist = build({ ...opts, dist: true })
    if (withDist.length <= text.length * (1 + DISTRICT_VOICE_MAX_GROWTH) && withDist.length <= DISTRICT_VOICE_MAX_CHARS) { text = withDist; districtAdded = true }
  }
  return { text, chars: text.length, dropped, districtAdded, sha256: createHash('sha256').update(text, 'utf8').digest('hex') }
}

export const SPOKEN_OK = /^[ऀ-ॣ।\s,!?]+$/
export const isSpeakable = (t) => SPOKEN_OK.test(t)
