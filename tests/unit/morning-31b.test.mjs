// Batch 31 Part B - the new morning post: weather advice, lead, themes, mandi rules, crop stage, banks, lint, nearby, and the 21-day rehearsal.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { buildAdvice, THRESHOLDS } from '../../scripts/morning/lib/advice.js'
import { pickCropStage, showDays, windowOf } from '../../scripts/morning/lib/cropStage.js'
import { pickLead, checkManual } from '../../scripts/morning/lib/lead.js'
import { summarizeDivision } from '../../scripts/morning/lib/mandi.js'
import { pickNearby, isLive } from '../../scripts/morning/lib/nearby.js'
import { quotableAnswer, themeFor } from '../../scripts/morning/lib/themes.js'
import { compose, lint, lintWords, weatherBlock, HARD_CHARS } from '../../scripts/morning/lib/compose.js'
import { loadData, expertFor, cropLineFor } from '../../scripts/morning/lib/generate.js'
import { buildVoiceScript } from '../../scripts/morning/voice/voiceScript.mjs'
import { cardData, renderCard } from '../../scripts/morning/card/render.mjs'
import { addDays, weekday, daysBetween } from '../../scripts/morning/lib/ist.js'
import { S } from '../../scripts/morning/strings.hi.js'
import { simulate, simulateDay, mandiRows, SIM_DAYS } from './helpers/sim31.mjs'

const DATA = loadData()

// ---------------------------------------------------------------- weather advice
const dry = { windows: { today: { level: 'dry', mm: 0 } }, days: [{ level: 'dry' }, { level: 'dry', mm: 0 }] }
const wetToday = (mm) => ({ windows: { today: { level: mm >= 2.5 ? 'light' : 'drizzle', mm } }, days: [{ level: 'dry' }, { level: 'dry', mm: 0 }] })
const model = (date, today = {}, sky = []) => ({
  date, districts: null, skyDays: sky, verdict: today.rainMm ? wetToday(today.rainMm) : dry,
  weather: { days: [0, 1, 2].map((n) => ({ date: addDays(date, n), tmin: 14, tmax: 28, rainMm: 0, rainProb: 0, windMax: 5, code: 1, ...(n === 0 ? today : {}) })) },
})
const skyOf = (date, o) => [0, 1, 2].map((n) => ({ date: addDays(date, n), tmin: 14, tmax: 28, rainMm: 0, code: 1, cloud: 10, rh: 40, ...o }))
const advise = (m, rules = DATA.weatherAdvice) => buildAdvice(m, rules, {})
const JAN = '2027-01-15'

test('W: each rule fires at its number and not just beyond it', () => {
  assert.equal(advise(model(JAN, { tmin: 4 })).ruleId, 'frost'); assert.notEqual(advise(model(JAN, { tmin: 5 })).ruleId, 'frost')
  assert.equal(advise(model(JAN, { rainMm: 5, rainProb: 80, code: 61 })).fired.includes('rain'), true); assert.equal(advise(model(JAN, { rainMm: 4.9 })).fired.includes('rain'), false) // Batch 31F: 5 mm
  assert.equal(advise(model(JAN, { tmin: 8 })).ruleId, 'cold_livestock'); assert.equal(advise(model(JAN, { tmin: 9 })).ruleId, 'calm')
  assert.equal(advise(model(JAN, { code: 45 })).ruleId, 'fog')
  const cloudy = (c) => ({ ...model(JAN, {}, skyOf(JAN, { cloud: c })) })
  assert.equal(advise(cloudy(THRESHOLDS.aphidCloud)).ruleId, 'aphid'); assert.equal(advise(cloudy(THRESHOLDS.aphidCloud - 1)).ruleId, 'calm')
  const rusty = (rh) => ({ ...model(JAN, { tmin: 11, tmax: 21 }, skyOf(JAN, { tmin: 11, tmax: 21, rh })), weather: { days: [0, 1, 2].map((n) => ({ date: addDays(JAN, n), tmin: 11, tmax: 21, rainMm: 0, rainProb: 0, windMax: 5, code: 1 })) } })
  assert.ok(advise(rusty(THRESHOLDS.rustHumidity)).fired.includes('rust')); assert.ok(!advise(rusty(THRESHOLDS.rustHumidity - 1)).fired.includes('rust'))
  assert.deepEqual(advise(rusty(90)).held, ['rust'], 'rust has no official threshold yet: held, never posted'); assert.equal(advise(rusty(90)).ruleId, 'calm')
})

test('W: rain in one district counts even when Sagar is dry', () => {
  const districts = (level) => [{ id: 'd', nameHi: 'x', available: true, today: { level, tmin: 14, tmax: 28 }, tomorrow: 'dry' }]
  assert.equal(advise({ ...model(JAN), districts: districts('moderate') }).ruleId, 'rain')
  assert.equal(advise({ ...model(JAN), districts: districts('light') }).ruleId, 'calm') // Batch 31F: "light" alone is not a warning
})

test('W: precedence warning > frost > rain > rust > aphid > cold_livestock > calm', () => {
  const all = model(JAN, { tmin: 3, rainMm: 8, rainProb: 90, code: 45 }, skyOf(JAN, { cloud: 90 }))
  const a = advise(all)
  assert.equal(a.ruleId, 'frost'); assert.deepEqual(a.fired, ['frost', 'rain', 'aphid', 'cold_livestock', 'fog'])
  assert.equal(advise({ ...all, officialWarning: { text_hi: 'चेतावनी' } }).ruleId, 'official_warning')
  assert.equal(advise(model(JAN, { tmin: 7 }, skyOf(JAN, { cloud: 90 }))).ruleId, 'aphid')
})

test('W: a missing humidity or cloud value means the rule does not fire', () => {
  const a = advise(model(JAN, { tmin: 11, tmax: 21 }, skyOf(JAN, { tmin: 11, tmax: 21, cloud: null, rh: null })))
  assert.ok(!a.fired.includes('rust') && !a.fired.includes('aphid'))
})

test('W: the wording rotates over seven variants; calm keeps its record for the old post', () => {
  const texts = [0, 1, 2, 3, 4, 5, 6].map((n) => advise(model(addDays(JAN, n), { tmin: 8 })).risk)
  assert.equal(new Set(texts).size, 7)
  assert.equal(advise(model(JAN)).ruleId, 'calm'); assert.ok(advise(model(JAN)).risk.length > 10)
})

test('W: no source means no "do not" line; unreviewed rules never post', () => {
  const rules = DATA.weatherAdvice.map((r) => (r.id === 'cold_livestock' ? { ...r, source_url: '' } : r))
  assert.equal(advise(model(JAN, { tmin: 8 }), rules).dont, null)
  assert.ok(advise(model(JAN, { tmin: 8 })).dont)
  assert.equal(advise(model(JAN, { tmin: 8 }), DATA.weatherAdvice.map((r) => ({ ...r, reviewed: false }))).ruleId, null)
})

test('W: every rule text passes lint and keeps the block short', () => {
  for (const r of DATA.weatherAdvice) {
    assert.ok(r.id && r.trigger && r.source_name && r.last_checked, r.id)
    const n = r.id === 'calm' ? 3 : 7 // Batch 31F
    assert.equal(r.risk_hi.length, n, r.id); assert.equal(r.do_hi.length, r.id === 'calm' ? 0 : n, r.id)
    for (const t of [...r.risk_hi, ...r.do_hi, ...r.dont_hi]) assert.deepEqual(lintWords(t), [], `${r.id}: ${t}`)
    for (let v = 0; v < n; v++) {
      const block = weatherBlock({ ...model(JAN), advice: { ruleId: r.id, risk: r.risk_hi[v], do: r.do_hi[v], dont: r.dont_hi[v] || null, also: null, reminder: false } })
      assert.ok(block.length <= THRESHOLDS.blockMaxChars, `${r.id} ${block.length}`)
    }
  }
})

test('W: the same risk for more than three days becomes a short reminder', () => {
  const cold = skyOf(JAN, {})
  const past = [-3, -2, -1].map((n) => ({ date: addDays(JAN, n), tmin: 7, tmax: 24, rainMm: 0, code: 1, cloud: 10, rh: 40 }))
  const a = advise(model(JAN, { tmin: 7 }, [...past, ...cold]))
  assert.equal(a.reminder, true)
  assert.equal(advise(model(JAN, { tmin: 7 }, [...past.slice(1), ...cold])).reminder, false)
})

// ---------------------------------------------------------------- lead
const sch = (deadline, o = {}) => ({ id: 's', title_hi: 'योजना', who_hi: 'किसान', source_name: 'स्रोत', verified: true, deadline, ...o })
const manual = (o = {}) => ({ id: 'm', date: JAN, reviewed: true, text_hi: 'ज़रूरी सूचना', link: '/mausam', source_name: 'विभाग', ...o })
const mandi = (delta, pct, common = 6) => ({ shown: [{ crop: { en: 'Wheat' }, name: 'गेहूं', delta, pct, common, prevPrice: 2600 }] })
const lead = (o) => pickLead({ date: JAN, ...o }, { lintText: (t) => lintWords(t) })

test('B2: manual, then warning, then deadline, then a real mandi move, then the theme', () => {
  const all = { manualLeads: [manual()], officialWarning: { text_hi: 'x' }, schemes: [sch(addDays(JAN, 3))], mandi: mandi(130, 5) }
  assert.equal(lead(all).type, 'manual')
  assert.equal(lead({ ...all, manualLeads: [] }).type, 'warning')
  assert.equal(lead({ ...all, manualLeads: [], officialWarning: null }).type, 'deadline')
  assert.equal(lead({ mandi: mandi(130, 5) }).type, 'mandi')
  assert.equal(lead({}).type, 'theme')
})

test('B2: a deadline leads at 14, 7, 5, 3, 2, 1 and 0 days; on the other days up to the date it is a reminder line', () => {
  //        days left, lead,       reminder
  const table = [[20, 'theme', false], [14, 'deadline', false], [13, 'theme', true], [8, 'theme', true], [7, 'deadline', false], [6, 'theme', true], [5, 'deadline', false],
    [4, 'theme', true], [3, 'deadline', false], [2, 'deadline', false], [1, 'deadline', false], [0, 'deadline', false], [-1, 'theme', false]]
  for (const [n, type, reminder] of table) {
    const r = lead({ schemes: [sch(addDays(JAN, n))] })
    assert.equal(r.type, type, `lead at ${n}`); assert.equal(r.reminders.length, reminder ? 1 : 0, `reminder at ${n}`)
  }
  assert.ok(lead({ schemes: [sch(addDays(JAN, 1))] }).text_lines[0].endsWith(S.leadDeadlineOne.replace('{title}', '')))
  assert.ok(lead({ schemes: [sch(JAN)] }).text_lines[0].endsWith(S.leadDeadlineLast.replace('{title}', '')))
  const off = lead({ schemes: [sch(addDays(JAN, 3), { verified: false })] })
  assert.equal(off.type, 'theme'); assert.equal(off.reminders.length, 0)
})

test('B2: several deadlines - the nearest lead day leads, the others get at most two reminder lines', () => {
  const at = (id, n) => sch(addDays(JAN, n), { id, title_hi: id })
  const r = lead({ schemes: [at('far', 7), at('near', 3)] })
  assert.equal(r.type, 'deadline'); assert.equal(r.items[0].id, 'near'); assert.deepEqual(r.reminders.map((x) => x.id), ['far'])
  assert.deepEqual(lead({ schemes: [at('a', 12), at('b', 2), at('c', 6)] }).reminders.map((x) => x.id), ['c', 'a']) // b leads
})

test('B2: a warning or a manual lead on the last day does not lose the deadline', () => {
  const r = lead({ officialWarning: { text_hi: 'x' }, schemes: [sch(JAN)] })
  assert.equal(r.type, 'warning'); assert.equal(r.reminders[0].days, 0)
})

// one scheme and nothing else in the Monday theme, so the block shown IS that scheme
const oneScheme = (deadline) => ({ ...DATA, moneyFacts: [], manualLeads: [], schemes: [{ ...sch(deadline), id: 'only' }] })

test('B2: no reminder line when the theme block already is that scheme; the line is there under any other theme', async () => {
  const monday = '2026-11-30' // before the themes' replay start, so no earlier day has used the one scheme
  const same = await simulateDay(monday, { data: oneScheme(addDays(monday, 5)) })
  assert.equal(same.model.theme.kind, 'scheme'); assert.deepEqual(same.model.reminders, []); assert.ok(!same.message.includes('⏳'))
  const other = await simulateDay(addDays(monday, 1), { data: oneScheme(addDays(monday, 5)) })
  assert.equal(other.model.lead.type, 'theme'); assert.equal(other.model.reminders.length, 1)
  assert.ok(other.message.includes([...other.model.theme.lines].pop() + '\n⏳'), 'directly below the theme block')
})

test('B1: over the limit the reminder line is the last thing to be dropped', async () => {
  const r = await simulateDay('2026-12-27', { data: { ...DATA, manualLeads: [] } }) // 4 days left: a reminder, not the lead
  assert.equal(r.model.reminders.length, 1); assert.ok(r.message.includes('⏳') && r.message.length <= HARD_CHARS)
  const grown = (extra) => compose({ ...r.model, theme: { ...r.model.theme, lines: [...r.model.theme.lines, 'क'.repeat(extra)] } })
  const some = grown(HARD_CHARS - r.message.length + 10)
  assert.ok(some.text.includes('⏳') && some.chars <= HARD_CHARS); assert.ok(!some.dropped.includes('reminder'))
  const huge = grown(HARD_CHARS)
  assert.equal(huge.dropped.at(-1), 'reminder'); assert.ok(!huge.text.includes('⏳'))
})

test('F: the crop-insurance week of 31 Dec 2026 - leads on 24, 26 and 28 to 31; reminder lines between; nothing after', async () => {
  const all = await sim()
  const got = all.filter((r) => r.date <= '2027-01-02').map((r) => [r.date.slice(5), r.model.lead.type === 'deadline' ? 'lead' : r.model.theme.kind, r.model.reminders.length])
  assert.deepEqual(got, [['12-24', 'lead', 0], ['12-25', 'pest', 1], ['12-26', 'lead', 0], ['12-27', 'recap', 1], ['12-28', 'lead', 0],
    ['12-29', 'lead', 0], ['12-30', 'lead', 0], ['12-31', 'lead', 0], ['01-01', 'pest', 0], ['01-02', 'kahawat', 0]])
  assert.ok(all.find((r) => r.date === '2026-12-31').message.includes(S.leadDeadlineLast.replace('{title}: ', '')))
})

test('B2: a mandi move needs 3% AND Rs 75 over 3 common markets', () => {
  assert.equal(lead({ mandi: mandi(80, 3) }).type, 'mandi')
  assert.equal(lead({ mandi: mandi(74, 4) }).type, 'theme')
  assert.equal(lead({ mandi: mandi(150, 2.9) }).type, 'theme')
  assert.equal(lead({ mandi: mandi(150, 5, 2) }).type, 'theme')
})

test('B2: a manual lead that breaks a rule is rejected with a reason and does not lead', () => {
  const bad = [{ reviewed: false }, { text_hi: 'एक\nदो\nतीन\nचार' }, { link: 'https://example.com' }, { source_name: '' }, { text_hi: 'आज ही बेचें' }]
  for (const o of bad) {
    assert.ok(checkManual(manual(o), (t) => lintWords(t)).error, JSON.stringify(o))
    const r = lead({ manualLeads: [manual(o)] })
    assert.equal(r.type, 'theme'); assert.ok(r.reasonLog.some((l) => l.startsWith('manual lead REJECTED')))
  }
  assert.equal(lead({ manualLeads: [manual({ date: addDays(JAN, 1) })] }).type, 'theme')
})

// ---------------------------------------------------------------- mandi
test('B5: the change counts only markets that reported on both days; under three, no figure', () => {
  const rows = mandiRows(JAN)
  const day = addDays(JAN, -1), prev = addDays(JAN, -2)
  const full = summarizeDivision(rows, day).shown[0]
  assert.equal(full.common, 6); assert.equal(full.nMandis, 6); assert.notEqual(full.delta, null)
  const thin = rows.filter((r) => !(r.price_date < day && r.commodity_en === 'Wheat' && !['Sagar APMC', 'Khurai APMC'].includes(r.market)))
  const w = summarizeDivision(thin, day).shown.find((c) => c.crop.en === 'Wheat')
  assert.equal(w.delta, null); assert.ok(prev)
})

test('B5: a market far above the day\'s median is listed as suspect', () => {
  const day = addDays(JAN, -1)
  const rows = mandiRows(JAN).map((r) => (r.price_date === day && r.commodity_en === 'Wheat' && r.market === 'Bina APMC' ? { ...r, modal_price: 5000 } : r))
  assert.ok(summarizeDivision(rows, day).suspect.some((s) => s.reason.includes('Bina APMC')))
})

// ---------------------------------------------------------------- crop stage
test('C: an item shows only inside its window and at most max_shows (never above 3) times', () => {
  for (const it of DATA.cropStage) {
    const days = showDays(it), { from, to } = windowOf(it)
    assert.ok(days.length >= 1 && days.length <= Math.min(it.max_shows, 3), it.id)
    for (const d of days) assert.ok(d >= from && d <= to, `${it.id} ${d}`)
    assert.ok(it.source_name && it.source_url && it.last_checked, it.id)
    assert.deepEqual(lintWords(it.text_hi), [], it.id)
  }
  let shows = 0
  for (let d = '2026-11-01'; d < '2027-03-01'; d = addDays(d, 1)) if (pickCropStage([{ ...DATA.cropStage[0], max_shows: 9 }], d)) shows++
  assert.equal(shows, 3)
})

test('C: an unreviewed item never posts; an irrigation item is held when rain is forecast', () => {
  const wheat = DATA.cropStage.find((c) => c.id === 'wheat-first-irrigation'), day = showDays(wheat)[0]
  assert.equal(pickCropStage([{ ...wheat, reviewed: false }], day), null)
  assert.equal(pickCropStage([wheat], day, { wet: true }), null)
  assert.equal(pickCropStage([wheat], day).id, wheat.id)
  assert.equal(cropLineFor({ cropStage: [wheat] }, day, { wet: true }), null)
})

test('C: a wheat irrigation line shows between 25 Dec and 15 Jan, at most three times', () => {
  const shown = (it) => { const out = []; for (let d = '2026-11-01'; d < '2027-03-01'; d = addDays(d, 1)) if (pickCropStage([it], d)) out.push(d); return out }
  const byId = (id) => DATA.cropStage.find((c) => c.id === id)
  // the tillering line is held today; this proves what it would do once it is approved
  for (const it of [{ ...byId('wheat-tillering'), reviewed: true }, byId('wheat-first-irrigation-late')]) {
    const days = shown({ ...it, max_shows: 9 })
    assert.equal(days.length, 3, it.id); assert.ok(days.some((d) => d >= '2026-12-25' && d <= '2027-01-15'), `${it.id} ${days}`)
  }
})

// ---------------------------------------------------------------- questions, expert, nearby
test('D: an answer with a dose or seed rate is never quoted; a theme item does not return within 28 days', () => {
  assert.equal(quotableAnswer({ question_hi: 'बीज दर?', answer_hi: '100 किलो बीज प्रति हेक्टेयर रखें।' }), null)
  assert.ok(quotableAnswer({ question_hi: 'जाँच?', answer_hi: 'कृषि विभाग से पूछें। वे बताते हैं।' }))
  const seen = new Map()
  for (let i = 0; i < 90; i++) {
    const date = addDays('2026-12-01', i)
    const t = themeFor(date, { data: DATA, sawaal: [], mandi: null }).theme
    for (const it of t?.items || []) {
      if (seen.has(it.key)) assert.ok(daysBetween(seen.get(it.key), date) >= 28, `${it.key} ${seen.get(it.key)} ${date}`)
      seen.set(it.key, date)
    }
  }
})

test('D: the expert slot is empty by default, shows the institution, and the name only when the expert approved it', () => {
  assert.deepEqual(DATA.expert, [])
  const rec = { id: 'e', name: 'नाम', designation: 'पद', institution: 'संस्था', text_hi: 'खेत देखें।', date_approved: JAN }
  assert.equal(expertFor([{ ...rec, approved_by_expert: false }], JAN)[0].who, 'संस्था')
  assert.equal(expertFor([{ ...rec, approved_by_expert: true }], JAN)[0].who, 'नाम, पद, संस्था')
  assert.deepEqual(expertFor([rec], addDays(JAN, 7)), [])
  assert.ok(weatherBlock({ ...model(JAN), expert: expertFor([rec], JAN) }).includes('संस्था'))
  assert.ok(lintWords(S.expertPhrase).length, 'the phrase is only allowed through the slot')
  assert.deepEqual(lintWords(S.expertPhrase, { expert: true }), [])
})

test('E: only live, not-test, not-disabled listings with a known place; category and place only; any weekday (31C)', () => {
  const tue = '2027-01-05'
  const l = (o) => ({ id: 'a', category: Object.keys(S.listingCategory)[0], village_name: 'Sagar', status: 'active', is_available: true, is_test_data: false, admin_disabled_at: null, expires_at: '2027-02-01T00:00:00Z', ...o })
  for (const o of [{ expires_at: '2027-01-01T00:00:00Z' }, { admin_disabled_at: '2027-01-01' }, { is_test_data: true }, { is_available: false }, { status: 'sold' }]) {
    assert.equal(isLive(l(o), tue), false, JSON.stringify(o)); assert.equal(pickNearby([l(o)], DATA.places, tue), null, JSON.stringify(o))
  }
  assert.equal(pickNearby([l({ village_name: 'call me 9999999999' })], DATA.places, tue), null)
  assert.ok(pickNearby([l()], DATA.places, '2027-01-06'))
  const n = pickNearby([l()], DATA.places, tue)
  assert.equal(n.lines.length, 1); assert.ok(n.lines[0].startsWith('📍 ') && n.lines[0].includes('सागर'))
})

// ---------------------------------------------------------------- banks and lint
test('H: enough reviewed items in every bank, each with a source and a check date, each passing lint', () => {
  const live = (list) => list.filter((x) => x.reviewed === true)
  assert.ok(live(DATA.kahawat).length >= 24, 'kahawat'); assert.ok(live(DATA.savingTips).length >= 16, 'tips')
  assert.ok(live(DATA.gyaanFarm).length >= 16, 'gyaan'); assert.ok(live(DATA.pests).length >= 10, 'pests')
  for (const bank of [DATA.kahawat, DATA.savingTips, DATA.gyaanFarm, DATA.pests]) for (const x of bank) {
    assert.ok(x.id && x.source_name && x.source_url && x.last_checked, x.id)
    if (x.reviewed === true) for (const t of [x.text_hi, x.see_hi, x.do_hi, x.kahawat_hi, x.meaning_hi, x.farm_lesson_hi].filter(Boolean)) assert.deepEqual(lintWords(t), [], `${x.id}: ${t}`)
  }
  for (const k of live(DATA.kahawat)) assert.ok(k.sources.length >= 2, k.id)
})

test('lint: best price, a dose, a chemical and IMD without a warning are all refused', () => {
  for (const t of ['सबसे ऊँचा भाव', 'सबसे अच्छा भाव', 'highest price', 'best price', `2 ${S.doseUnits[0]}`, S.chemicalWords[0], S.imdWords[0]]) assert.ok(lintWords(t).length, t)
  assert.deepEqual(lintWords(S.imdWords[0], { warning: true }), [])
  assert.ok(lint(`${S.greeting}\n\nkissansahyog.com/a?utm_source=x kissansahyog.com/b`).some((b) => b.includes('more than one link')))
})

// ---------------------------------------------------------------- the 21-day rehearsal
let runs
const sim = async () => (runs ||= await simulate())
const themeFirstLine = (r) => (r.model.lead.type === 'theme' ? r.model.theme?.lines[0] : null)

test('F: every simulated day - under 1400 characters, lint passes, one link, a weather block every day', async () => {
  const all = await sim()
  assert.equal(all.length, SIM_DAYS)
  for (const r of all) {
    assert.ok(r.message.length <= HARD_CHARS, `${r.date} ${r.message.length}`); assert.deepEqual(r.violations, [], r.date)
    assert.equal(r.message.match(/kissansahyog\.com/g).length, 1, r.date); assert.ok(r.message.includes(S.adviceHeading), r.date)
    assert.ok(!r.report.includes('repetition check (theme items, last 28 days): FAILED'), r.date)
  }
})

test('F: no two days in a row open the theme block alike; at least four weather risks; every theme and lead type appears', async () => {
  const all = await sim()
  for (let i = 1; i < all.length; i++) if (themeFirstLine(all[i])) assert.notEqual(themeFirstLine(all[i]), themeFirstLine(all[i - 1]), all[i].date)
  assert.ok(new Set(all.map((r) => r.model.advice.ruleId)).size >= 4)
  assert.deepEqual([...new Set(all.map((r) => r.model.lead.type))].sort(), ['deadline', 'mandi', 'manual', 'newyear', 'theme', 'warning'])
  const themes = new Set(all.map((r) => r.model.theme?.kind))
  for (const t of ['scheme', 'mela', 'sawaal', 'gyaan', 'pest', 'kahawat', 'recap']) assert.ok(themes.has(t), t)
})

test('B7: polls only on Wednesday and Saturday, never under a warning or a manual lead', async () => {
  for (const r of await sim()) {
    if (r.poll) { assert.ok([3, 6].includes(weekday(r.date)), r.date); assert.ok(!['warning', 'manual'].includes(r.model.lead.type), r.date) }
  }
  assert.ok((await sim()).some((r) => r.poll))
})

test('B6: the voice reads the block and stays within its length on every simulated day', async () => {
  for (const r of await sim()) {
    const v = buildVoiceScript(r.model)
    assert.ok(v.chars >= 250 && v.chars <= 850, `${r.date} ${v.chars}`)
    assert.doesNotMatch(v.text, /[A-Za-z0-9]/, r.date)
  }
})

let browser
after(async () => { if (browser) await browser.close() })
test('B6: the card renders without overflow on every simulated day', async () => {
  browser = await chromium.launch()
  for (const r of await sim()) assert.deepEqual((await renderCard(cardData(r.model), { browser })).overflow, [], r.date)
})

test('F: a day with only two common markets shows prices with no change figure', async () => {
  const r = await simulateDay('2027-01-05')
  assert.equal(r.model.mandi.shown.length, 3)
  for (const c of r.model.mandi.shown) assert.equal(c.delta, null)
  assert.ok(cardData(r.model))
})
