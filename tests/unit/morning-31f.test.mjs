// Batch 31F - the repetition guard over 34 simulated posts (29 Dec to 31 Jan), and one test for each of the fixes B1 to B5.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { simulate, simulateDay, measure, contentLines, mandiTable, weatherCases, fillerIn, doubledPrices as doubledInSim } from '../../scripts/morning/simulate.mjs'
import { generate, loadData } from '../../scripts/morning/lib/generate.js'
import { compose, lint, mandiBox, rainText, TARGET_CHARS, HARD_CHARS } from '../../scripts/morning/lib/compose.js'
import { buildAdvice } from '../../scripts/morning/lib/advice.js'
import { divisionWeather } from '../../scripts/morning/lib/division.js'
import { summarizeDivision, fourthCrop, BOX } from '../../scripts/morning/lib/mandi.js'
import { doubledPrices } from '../../scripts/morning/lib/printed.js'
import { buildVoiceScript, isSpeakable } from '../../scripts/morning/voice/voiceScript.mjs'
import { addDays } from '../../scripts/morning/lib/ist.js'
import { loadFixture } from '../../scripts/morning/fixtures.js'
import { S, fmt } from '../../scripts/morning/strings.hi.js'
import { CROPS } from '../../src/content/crops.js'
import { OLD_DATA_DIR } from './helpers/contentOff.mjs'

delete process.env.MORNING_CONTENT // the helper above sets the kill switch for the old tests; every call here passes its own env
const DATA = loadData()
const RUNS = await simulate()
const M = measure(RUNS, DATA)
const starts = (t) => t.split('{')[0]

// ---------------------------------------------------------------- the guard
test('31F guard: no filler sentence in any post', () => {
  assert.equal(RUNS.length, 34)
  assert.deepEqual(M.filler, [])
  assert.deepEqual(RUNS.filter((r) => r.violations.length).map((r) => `${r.date}: ${r.violations.join(', ')}`), [])
})
test('31F guard: no rain or irrigation warning for under 5 mm', () => assert.deepEqual(M.rainUnder5, []))
test('31F guard: no crop price twice in one post', () => assert.deepEqual(M.doubled, []))
test('31F guard: no line more than twice in 7 posts; no two posts in a row share 2 lines', () => {
  assert.deepEqual(M.repeated, [])
  assert.deepEqual(M.pairs, [])
})
test('31F guard: length', () => {
  assert.deepEqual(M.over1400, [])
  assert.ok(M.over1100.length <= RUNS.length * 0.1, `${M.over1100.length} posts over ${TARGET_CHARS}`)
})
test('31F guard: no price line from fewer than half the usual mandis', () => assert.deepEqual(M.thin, []))
test('31F guard: nothing unreviewed is printed', () => {
  assert.deepEqual(RUNS.filter((r) => !r.report.includes('unreviewed items used: none')).map((r) => r.date), [])
})
test('31F guard: the same weather every day still never repeats an advice sentence within a week', async () => {
  const dry = { tmin: 14, tmax: 27, rainMm: 0, rainProb: 0, code: 1, windMax: 5 }
  const sentences = DATA.weatherAdvice.flatMap((r) => [...r.risk_hi, ...r.do_hi, ...r.dont_hi])
  for (const [name, o, cloud] of [['calm', {}, 10], ['cold', { tmin: 7 }, 10], ['frost', { tmin: 3 }, 10], ['rain', { rainMm: 8, code: 61 }, 10], ['aphid', {}, 90], ['fog', { code: 45 }, 10]]) {
    const runs = await simulate({ days: 60, cases: [{ name, days: [0, 1, 2].map(() => ({ ...dry, ...o })), cloud, rh: 40 }] })
    for (let i = 0; i + 7 <= runs.length; i++) {
      const seen = runs.slice(i, i + 7).flatMap((r) => sentences.filter((t) => contentLines(r.message).some((l) => l.includes(t))))
      assert.equal(new Set(seen).size, seen.length, `${name}, week from ${runs[i].date}`)
    }
  }
})

// ---------------------------------------------------------------- B1 filler
test('31F B1: the lint refuses filler; the checks of the simulation see it too', () => {
  for (const t of S.fillerLines) assert.ok(lint(`${S.greeting}\nutm_source=x\n${t}`).some((b) => b.startsWith('filler line')), t)
  const bare = `${S.greeting}\nutm_source=x\n\n${S.themeRecap}\n${S.recapRemember}`
  assert.ok(lint(bare).some((b) => b.startsWith('filler line')))
  assert.ok(fillerIn(bare, DATA).length)
  const dated = `${bare}\n${fmt(S.recapDeadline, { title: 'x', date: '2' })}`
  assert.ok(!lint(dated).some((b) => b.startsWith('filler line')))
})

// ---------------------------------------------------------------- B2 rain
const JAN = '2027-01-15'
const rainModel = (mm, districtLevel = null, tomorrow = false) => ({
  date: JAN, skyDays: [],
  verdict: { windows: { today: { level: !tomorrow && mm >= 2.5 ? 'light' : !tomorrow && mm >= 1 ? 'drizzle' : 'dry', mm: tomorrow ? 0 : mm } }, days: [{ level: 'dry' }, { level: tomorrow ? 'light' : 'dry', mm: tomorrow ? mm : 0 }] },
  weather: { days: [0, 1, 2].map((n) => ({ date: addDays(JAN, n), tmin: 14, tmax: 28, rainMm: n === (tomorrow ? 1 : 0) ? mm : 0, rainProb: 70, windMax: 5, code: 61 })) },
  districts: districtLevel ? [{ id: 'd', nameHi: 'x', available: true, today: { level: districtLevel, tmin: 14, tmax: 28 }, tomorrow: 'dry' }] : null,
})
const fired = (m) => buildAdvice(m, DATA.weatherAdvice).fired.includes('rain')

test('31F B2: 1 mm and 2.4 mm fire nothing, 5 mm fires rain; a moderate district fires, a light one does not', () => {
  assert.equal(fired(rainModel(1)), false)
  assert.equal(fired(rainModel(2.4)), false)
  assert.equal(fired(rainModel(1, 'light')), false)
  assert.equal(fired(rainModel(5)), true)
  assert.equal(fired(rainModel(5, null, true)), true)
  assert.equal(fired(rainModel(1, 'moderate')), true)
  assert.equal(rainText(divisionWeather(rainModel(1, 'light'))), S.divisionMinorToday)
  assert.equal(rainText(divisionWeather(rainModel(2, null, true))), S.divisionMinorTomorrow)
})
test('31F B2: a drizzle today does not hide real rain tomorrow', () => {
  const m = rainModel(8, null, true)
  m.verdict.windows.today = { level: 'drizzle', mm: 1 }
  assert.equal(divisionWeather(m).rainDay, 1)
})
test('31F B2: an official warning still wins', () => {
  const a = buildAdvice({ ...rainModel(1), officialWarning: { text_hi: 'x' } }, DATA.weatherAdvice)
  assert.equal(a.ruleId, 'official_warning')
})

// ---------------------------------------------------------------- B3 one price once
const SUNDAY = '2027-01-03'
test('31F B3: on a Sunday the week move is on the price box line and the recap has no prices', async () => {
  const r = await simulateDay(SUNDAY, (await weatherCases())[0], { rows: mandiTable(addDays(SUNDAY, -1)) })
  assert.equal(r.model.theme.kind, 'recap')
  assert.ok(r.model.mandi.isYesterday)
  const [, recap] = r.message.match(new RegExp(`(${r.model.theme.title.replace(/[*]/g, '\\*')}[\\s\\S]*?)\\n\\n`))
  assert.ok(!recap.includes('₹'))
  assert.match(mandiBox(r.model), new RegExp(starts(S.boxWeekChange.slice(3))))
  assert.deepEqual(r.violations, [])
})
test('31F B3: a price printed twice fails the lint; the move line counts as that price', () => {
  const crop = CROPS[0].hi
  const box = fmt(S.boxLine, { crop, price: '2,700', n: 30, change: '' })
  const move = fmt(S.leadMove, { crop, from: '2,600', to: '2,700' })
  assert.equal(doubledPrices(`${move}\n${box}`).length, 1)
  assert.equal(doubledInSim(`${move}\n${box}`, [crop]).length, 1)
  assert.equal(doubledPrices(box).length, 0)
  assert.ok(lint(`${S.greeting}\nutm_source=x\n${box}\n${box}`).some((b) => b.startsWith('price printed twice')))
})

// ---------------------------------------------------------------- B4 the price box
const row = (commodity_en, market, price_date, modal_price) => ({ commodity_en, market, district: 'Sagar', price_date, modal_price })
const dayRows = (date, counts) => Object.entries(counts).flatMap(([crop, n]) => Array.from({ length: n }, (_, i) => row(crop, `m${i}`, date, 3000 + i)))
const history = (counts, days = 14) => Array.from({ length: days }, (_, i) => dayRows(addDays(JAN, -i - 1), counts)).flat()

test('31F B4: a crop with under half its usual mandis is left out and the next one takes its place', () => {
  const usual = { Wheat: 20, Gram: 12, Mustard: 12, Lentil: 8 }
  const sum = summarizeDivision([...history(usual), ...dayRows(JAN, { Wheat: 10, Gram: 5, Mustard: 6, Lentil: 8 })], JAN)
  assert.deepEqual(sum.shown.map((c) => c.crop.en), ['Wheat', 'Mustard', 'Lentil'])
  assert.ok(sum.skipped.some((s) => s.crop === 'Gram' && s.reason.startsWith('thin')))
  assert.equal(summarizeDivision([...history(usual), ...dayRows(JAN, { Wheat: 4, Gram: 4, Mustard: 4, Lentil: 3 })], JAN).shown.length, 0)
  assert.equal(mandiBox({ date: addDays(JAN, 1), mandi: null }), S.mandiNone)
})
test('31F B4: old prices are one short line with no arrow and no mandi count', () => {
  const sum = summarizeDivision(mandiTable(JAN), addDays(JAN, -2))
  const text = mandiBox({ date: addDays(JAN, 1), mandi: { ...sum, date: addDays(JAN, -2), isYesterday: false } })
  assert.equal(text.split('\n').length, 1)
  assert.ok(text.startsWith(starts(S.boxHeaderOld)))
  assert.ok(!text.includes(S.mandiArrowUp) && !text.includes(S.mandiArrowDown) && !text.includes(S.boxLine.split('{n}')[1].split('{')[0].trim()))
  assert.equal(text.split('₹').length - 1, 3)
})
test('31F B4: the fourth crop is never the same two days in a row and fills only spare room', async () => {
  const rows = mandiTable(addDays(JAN, 20), 60)
  let last = null
  for (let i = 0; i < 20; i++) {
    const c = fourthCrop(rows, addDays(JAN, i))?.crop.slug || null
    if (c) { assert.notEqual(c, last); assert.ok(BOX.fourth.includes(c)) }
    last = c
  }
  for (const r of RUNS) if (r.message.length > TARGET_CHARS) assert.equal(r.compose.opts.fourth, false, r.date)
  assert.ok(RUNS.every((r) => r.message.length <= HARD_CHARS))
})

// ---------------------------------------------------------------- B5 wording
test('31F B5: across 60 days no rule says the same sentence twice within 7 days', () => {
  for (const rule of DATA.weatherAdvice.filter((r) => r.id !== 'calm')) {
    for (const field of ['risk_hi', 'do_hi', 'dont_hi']) if (rule[field].length) assert.ok(rule[field].length >= 7, `${rule.id} ${field}`)
  }
  const cold = { ...rainModel(0), weather: null }
  const texts = []
  for (let i = 0; i < 60; i++) {
    const date = addDays(JAN, i)
    const weather = { days: [0, 1, 2].map((n) => ({ date: addDays(date, n), tmin: 7, tmax: 27, rainMm: 0, rainProb: 0, windMax: 5, code: 1 })) }
    const a = buildAdvice({ ...cold, date, weather, verdict: { windows: { today: { level: 'dry', mm: 0 } }, days: [{ level: 'dry' }, { level: 'dry', mm: 0 }] } }, DATA.weatherAdvice)
    assert.equal(a.ruleId, 'cold_livestock', date)
    for (const k of ['risk', 'do', 'dont']) assert.ok(!texts.slice(-6).some((t) => t[k] === a[k]), `${date} ${k}`)
    texts.push(a)
  }
})

// ---------------------------------------------------------------- voice and the kill switch
test('31F voice: at most 750 characters, no heading, no web address, speakable', () => {
  for (const r of RUNS) {
    const v = buildVoiceScript(r.model)
    assert.ok(v.chars <= 750, `${r.date} ${v.chars}`)
    assert.ok(isSpeakable(v.text), r.date)
    for (const h of [S.themeRecap, S.themeMela, S.themeScheme, S.leadTitle, S.adviceHeading]) assert.ok(!v.text.includes(h.replace(/[^\u0900-\u097f ]/g, '').trim()), `${r.date} ${h}`)
  }
})
test('31F: MORNING_CONTENT=off still builds the old post byte for byte', async () => {
  const fx = loadFixture('normal')
  const r = await generate({ date: fx.date, data: loadData(OLD_DATA_DIR), nowIso: `${fx.date}T01:00:00Z`, env: { MORNING_CONTENT: 'off' }, loaders: { weather: async () => fx.weather, mandi: async () => ({ rows: fx.rows, flag: 'fixture' }) } })
  assert.equal(r.message, compose(r.model).text)
  assert.equal(createHash('sha256').update(r.message).digest('hex'), '9b40bfad980c0e56f057de0d2a0f9e850ef9938cd26e79670c433e575a928cb6') // the hash of this post on main before Batch 31F
})
