// Batch 31C - the thin-day rule, the daily second block, the poll question in the message, and sayings that fit the season.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooseDate } from '../../scripts/morning/lib/mandi.js'
import { loadData } from '../../scripts/morning/lib/generate.js'
import { themeFor } from '../../scripts/morning/lib/themes.js'
import { pickPoll } from '../../scripts/morning/lib/poll.js'
import { pickSecond, moneyPool, REPEAT_DAYS } from '../../scripts/morning/lib/secondBlock.js'
import { compose, lint, HARD_CHARS } from '../../scripts/morning/lib/compose.js'
import { buildVoiceScript } from '../../scripts/morning/voice/voiceScript.mjs'
import { addDays, weekday, daysBetween } from '../../scripts/morning/lib/ist.js'
import { S, fmt } from '../../scripts/morning/strings.hi.js'
import { simulateDay, mandiRows, simData } from './helpers/sim31.mjs'

const DATA = loadData()
const DAY = '2026-12-25'

// ---------------------------------------------------------------- part 1: the thin day
const day = (date, n, price = 2600) => Array.from({ length: n }, (_, i) => ({ price_date: date, market: `M${i}`, modal_price: price }))
const history = (n = 32, days = 13) => Array.from({ length: days }, (_, i) => day(addDays(DAY, -(i + 1)), n)).flat()

test('chooseDate: a thin yesterday gives the day before; a normal yesterday is used', () => {
  assert.deepEqual(chooseDate([...day(DAY, 14), ...history()], DAY), { date: addDays(DAY, -1), isYesterday: false })
  assert.deepEqual(chooseDate([...day(DAY, 30), ...history()], DAY), { date: DAY, isYesterday: true })
})

test('chooseDate: no rows for yesterday, only thin days, no rows at all, rows after yesterday', () => {
  assert.deepEqual(chooseDate(history(), DAY), { date: addDays(DAY, -1), isYesterday: false })
  const onlyThin = [...[0, 1, 2].flatMap((i) => day(addDays(DAY, -i), 10)), ...Array.from({ length: 11 }, (_, i) => day(addDays(DAY, -(i + 3)), 32)).flat()]
  assert.deepEqual(chooseDate(onlyThin, DAY), { date: DAY, isYesterday: true })
  assert.equal(chooseDate([], DAY), null)
  assert.deepEqual(chooseDate([...day(addDays(DAY, 1), 40), ...day(DAY, 30), ...history()], DAY), { date: DAY, isYesterday: true })
})

test('chooseDate: exactly 60% of the usual count is normal, one market less is thin; empty prices do not count', () => {
  assert.equal(chooseDate([...day(DAY, 18), ...history(30)], DAY).date, DAY)
  assert.equal(chooseDate([...day(DAY, 17), ...history(30)], DAY).date, addDays(DAY, -1))
  const blanks = [null, 0].flatMap((p) => day(DAY, 30, p).map((r, i) => ({ ...r, market: `B${p}${i}` })))
  assert.equal(chooseDate([...day(DAY, 17), ...blanks, ...history(30)], DAY).date, addDays(DAY, -1))
})

test('a thin yesterday: the post and the voice give the older date, and the report says so', async () => {
  const date = '2026-12-26', thin = addDays(date, -1)
  const rows = mandiRows(date).filter((r) => r.price_date !== thin || ['Sagar APMC', 'Khurai APMC', 'Bina APMC'].includes(r.market))
  const r = await simulateDay(date, { rows })
  assert.ok(r.message.includes(fmt(S.boxHeaderOld, { date: `24 ${S.months[11]}` })))
  assert.ok(buildVoiceScript(r.model).text.includes(S.voicePrices.replace('अब {date} ', '')))
  assert.ok(!buildVoiceScript(r.model).text.includes(S.voicePricesYesterday))
  assert.ok(r.report.includes('mandi date used: 2026-12-24 (older than yesterday)'))
})

// ---------------------------------------------------------------- part 4: sayings and seasons
const saturdays = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, 7 * i))
const sayingOf = (date, data, draft = false) => {
  const t = themeFor(date, { data, sawaal: [], mandi: null, draft }).theme
  return t?.kind === 'kahawat' ? data.kahawat.find((k) => k.id === t.items[0].id) : null
}

test('sayings over 60 Saturdays: none out of its months; the monsoon ones only in June to September', () => {
  const got = saturdays('2026-12-05', 60).map((d) => ({ d, month: Number(d.slice(5, 7)), k: sayingOf(d, DATA) })).filter((x) => x.k)
  assert.ok(got.length >= 50)
  for (const { d, month, k } of got) {
    if (k.season_months) assert.ok(k.season_months.includes(month), `${d} ${k.id}`)
    assert.equal(k.reviewed, true, `${d} ${k.id} is held`)
    if (['kh11', 'kh12', 'kh13'].includes(k.id)) assert.ok(month >= 6 && month <= 10, `${d} ${k.id}`)
  }
  assert.ok(got.some((x) => ['kh11', 'kh12', 'kh13'].includes(x.k.id) && x.month >= 6 && x.month <= 9), 'a seasonal saying is preferred in its season')
})

test('sayings: an approved winter saying is preferred in December; a held one posts only with --draft', () => {
  const winter = DATA.kahawat.filter((k) => ['kh32', 'kh33', 'kh34', 'kh35', 'kh36'].includes(k.id))
  assert.equal(winter.length, 5)
  for (const k of winter) { assert.equal(k.reviewed, false, k.id); assert.ok(k.season_months.length && k.sources.length >= 2, k.id) }
  const approved = { ...DATA, kahawat: DATA.kahawat.map((k) => (k.id === 'kh32' ? { ...k, reviewed: true } : k)) }
  assert.equal(sayingOf('2026-12-05', approved).id, 'kh32')
  assert.ok(winter.some((k) => k.id === sayingOf('2026-12-05', DATA, true).id), 'draft shows the held winter sayings first')
})

// ---------------------------------------------------------------- part 2: the second block
const RUN = Array.from({ length: 28 }, (_, i) => addDays('2026-12-26', i)) // Batch 31D: from the day the dated money facts run
const run = async (opts) => { const out = []; for (const date of RUN) out.push({ date, ...(await simulateDay(date, opts)) }); return out }
function checkRun(all) {
  const last = new Map()
  for (const r of all) {
    const s = r.model.second
    assert.ok(s, `${r.date}: no second block`)
    assert.ok(r.message.length <= HARD_CHARS, `${r.date} ${r.message.length}`)
    assert.deepEqual(r.violations, [], r.date); assert.deepEqual(lint(r.message, { warning: !!r.model.officialWarning }), [], r.date)
    assert.ok(r.report.includes(`second block: ${s.kind} (${s.ids.join(', ')})`), r.date)
    if (s.lines.length) assert.ok(r.message.indexOf(s.lines.join('\n')) > 0 && r.message.indexOf(s.lines[0]) < r.message.indexOf('🛒'), `${r.date}: above the mandi box`)
    if (s.kind === 'fair') continue // Batch 31D: countdown days only (14, 7, 3, 1), checked in morning-31d
    for (const id of s.ids) {
      if (last.has(`${s.kind}:${id}`)) assert.ok(daysBetween(last.get(`${s.kind}:${id}`), r.date) >= REPEAT_DAYS, `${s.kind} ${id} ${last.get(`${s.kind}:${id}`)} ${r.date}`)
      last.set(`${s.kind}:${id}`, r.date)
    }
  }
}

test('second block: 28 days, one every day, nothing but the fair countdown repeats inside 7 days', async () => {
  const all = await run()
  checkRun(all)
  for (const r of all) {
    if (r.model.mela) assert.notEqual(r.model.second.kind, 'fair', `${r.date}: the fuller reminder is already there`)
    if (r.model.lead.type === 'theme' && r.model.theme?.kind === 'mela') assert.notEqual(r.model.second.kind, 'fair', `${r.date}: the countdown is already there`)
  }
  assert.ok(all.some((r) => r.model.second.kind === 'fair'))
})

test('second block without fairs: listings on any weekday, never one category two days running; then money facts', async () => {
  const data = { ...simData(), events: [] }
  const l = (id, category) => ({ id, category, village_name: 'Sagar', status: 'active', is_available: true, is_test_data: false, admin_disabled_at: null, expires_at: '2027-03-01T00:00:00Z' })
  const all = await run({ data, listings: [l('a', 'equipment'), l('b', 'bhusa'), l('c', 'equipment')] })
  checkRun(all)
  assert.ok(all.some((r) => r.model.second.kind === 'nearby' && ![2, 5].includes(weekday(r.date))))
  assert.ok(all.filter((r) => r.model.second.kind === 'money').length > 14)
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1].model.second, b = all[i].model.second
    if (a.kind === 'nearby' && b.kind === 'nearby') assert.deepEqual(b.categories.filter((c) => a.categories.includes(c)), [], all[i].date)
  }
  const two = all.find((r) => r.model.second.kind === 'nearby' && r.model.second.ids.length === 2)
  assert.equal(two.model.second.lines[0], S.nearbyHeading)
})

test('second block: a money fact is never one the theme block already shows; the crop-stage line is the last choice', async () => {
  for (const r of await run({ data: { ...simData(), events: [] }, listings: [] })) {
    if (r.model.lead.type !== 'theme' || r.model.second.kind !== 'money') continue
    const shown = r.model.theme.shown.map((i) => i.id)
    assert.ok(!shown.includes(r.model.second.ids[0]), `${r.date} ${r.model.second.ids}`)
  }
  assert.ok(moneyPool(DATA, '2026-12-26', false).length >= REPEAT_DAYS)
  const bare = { ...DATA, events: [], moneyFacts: [], schemes: [] }
  const got = pickSecond('2026-12-26', { data: bare, today: { lead: 'theme', cropLine: { id: 'x' } } })
  assert.deepEqual([got.kind, got.ids, got.lines], ['crop-stage', ['x'], []])
})

test('second block is dropped before the teaser when the post is too long', async () => {
  const r = await simulateDay('2026-12-26')
  const c = compose({ ...r.model, second: { lines: ['क'.repeat(HARD_CHARS)] } })
  assert.equal(c.dropped[0], 'second'); assert.ok(!c.dropped.includes('teaser'))
})

// ---------------------------------------------------------------- part 3: the poll
test('poll: the question is in the message only when there is a poll; the saved poll text is unchanged', async () => {
  const wed = await simulateDay('2026-12-30'), thu = await simulateDay('2026-12-31')
  const q = DATA.polls.find((p) => p.id === wed.pollQuestionId)
  assert.ok(wed.message.endsWith(`${fmt(S.pollQuestion, { question: q.question_hi })}\n${S.pollBelow}`))
  assert.equal(wed.poll.split('\n')[1], q.question_hi)
  assert.equal(thu.poll, ''); assert.ok(!thu.message.includes(S.pollBelow) && !thu.message.includes('🗳️'))
})

test('poll: retired ones are never picked; every live one has 2 or 3 options and a label', () => {
  const retired = DATA.polls.filter((p) => p.retired).map((p) => p.id)
  assert.deepEqual(retired, ['p09', 'p10', 'p12'])
  for (let i = 0; i < 366; i++) for (const weekdays of [true, false]) assert.ok(!retired.includes(pickPoll(DATA.polls, addDays('2026-12-01', i), { weekdays }).id))
  for (const p of DATA.polls) { assert.ok(p.options_hi.length >= 2 && p.options_hi.length <= 3, p.id); assert.ok(p.yes_label && p.from && p.to, p.id) }
  assert.equal(new Set(DATA.polls.map((p) => p.id)).size, DATA.polls.length)
})
