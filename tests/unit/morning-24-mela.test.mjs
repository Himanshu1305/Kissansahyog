// Batch 24, rewritten for Batch 31. The daily "किसान मेला" block is gone (founder decision). A fair now appears as the Tuesday countdown,
// as a one-line reminder 7 days and 1 day before, and in the Sunday recap. The gates (far, unreviewed, over, kill switch) are unchanged.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { melaItems, pickMela, pickSlot, festivalToday, upcomingItems, MELA_WINDOW_DAYS, MELA_REMINDER_DAYS } from '../../scripts/morning/lib/content.js'
import { compose, lint, HARD_CHARS, DROP_STEPS } from '../../scripts/morning/lib/compose.js'
import { generate, loadData } from '../../scripts/morning/lib/generate.js'
import { loadFixture } from '../../scripts/morning/fixtures.js'
import { S } from '../../scripts/morning/strings.hi.js'

const DATA = loadData()
const day = async (date, { env = {}, draft = false, data = DATA } = {}) => {
  const fx = loadFixture('normal', date)
  return generate({ date, draft, data, loaders: { weather: async () => fx.weather, mandi: async () => ({ rows: fx.rows, flag: 'fixture' }) }, nowIso: `${date}T01:00:00Z`, env })
}
const fair = (n, o = {}) => ({ id: `f${n}`, kind: 'fair', title_hi: `मेला${n}`, date: '2027-01-09', date_to: '2027-01-11', place_hi: 'इंदौर', state: 'Madhya Pradesh', scope: 'near', reviewed: true, ...o })

test('Tuesday 29 Dec 2026: the countdown block has name, place, dates, days left, the reason and the next fair line', async () => {
  const data = { ...DATA, schemes: [], events: [fair(1, { why_hi: 'वजह' }), fair(2, { date: '2027-01-20', date_to: '2027-01-21' })] } // no deadline lead that day
  const r = await day('2026-12-29', { data })
  assert.equal(r.model.theme.kind, 'mela')
  const l = r.message.split('\n'), i = l.indexOf(S.melaCountdownHeading)
  assert.ok(i > 0)
  assert.deepEqual(l.slice(i + 1, i + 7), ['मेला1 · इंदौर', '9 जनवरी से 11 जनवरी', 'सिर्फ़ 11 दिन बाकी', 'क्यों जाएँ: वजह', 'अगला मेला: मेला2 · इंदौर (20 जनवरी)', '']) // Batch 31F: no 'note the date' closer
  assert.ok(r.message.includes('utm_campaign=morning_mela'))
  assert.deepEqual(lint(r.message), []); assert.ok(r.message.length <= HARD_CHARS)
})

test('no daily fair block: one quiet line only on a countdown day (31D), and the fuller reminder at 7 days and 1 day', async () => {
  const data = { ...DATA, events: [fair(1)] }
  assert.deepEqual(MELA_REMINDER_DAYS, [7, 1])
  for (const d of ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-04', '2027-01-07']) assert.ok(!(await day(d, { data })).message.includes('मेला1'), d)
  const three = (await day('2027-01-06', { data })).message.split('\n').filter((l) => l.includes('मेला1')) // 3 days before
  assert.equal(three.length, 1); assert.ok(three[0].startsWith('🎪 अगला किसान मेला: '))
  const seven = await day('2027-01-02', { data }), one = await day('2027-01-08', { data })
  assert.ok(seven.message.includes('🎪 7 दिन बाद मेला1, इंदौर (9 जनवरी से)'))
  assert.ok(one.message.includes('🎪 कल से मेला1, इंदौर'))
  assert.ok(one.report.includes('mela reminder: f1'))
})

test('the Sunday recap names the coming fairs', () => {
  const s = pickSlot('2027-01-03', { data: { events: [fair(1)] }, env: {}, summary: null })
  assert.equal(s.kind, 'recap'); assert.ok(s.lines.join('\n').includes('मेला1'))
})

test('window: 30 days before the first day, running during the fair, gone the day after the last day', () => {
  const data = { events: [fair(1)] }
  assert.equal(MELA_WINDOW_DAYS, 30)
  assert.equal(melaItems('2026-12-10', data, false).length, 1, '30 days before')
  assert.equal(melaItems('2026-12-09', data, false).length, 0, '31 days before')
  assert.equal(melaItems('2027-01-11', data, false)[0].days, 0)
  assert.equal(melaItems('2027-01-12', data, false).length, 0)
})

test('gates: far, other-state and unreviewed fairs never show without --draft; nearest first; --draft lists the unreviewed', () => {
  const data = { events: [fair(1, { date: '2027-01-20', date_to: '2027-01-21' }), fair(2, { date: '2027-01-10' }), fair(4, { scope: 'far' }), fair(5, { reviewed: false }), fair(6, { state: 'Punjab' })] }
  assert.deepEqual(melaItems('2027-01-05', data, false).map((x) => x.id), ['f2', 'f1'])
  const one = { events: [fair(5, { reviewed: false, date: '2027-01-12', date_to: '2027-01-13' })] }
  assert.equal(pickMela('2027-01-05', { data: one, env: {} }), null)
  assert.deepEqual(pickMela('2027-01-05', { draft: true, data: one, env: {} }).usedUnreviewed, ['f5'])
})

test('upcoming list never holds a fair; festivals and windows still show', () => {
  const data = { events: [fair(1), { id: 'w', kind: 'window', title_hi: 'खिड़की', date: '2026-12-01', date_to: '2027-01-05', scope: 'near', reviewed: true }, { id: 'v', kind: 'festival', title_hi: 'पर्व', date: '2026-12-10', scope: 'near', reviewed: true }] }
  assert.deepEqual(upcomingItems('2026-11-24', data, false).map((x) => x.id), ['w', 'v'])
})

test('festival from events.json: only the day itself, reviewed and near; far (Chhath) never', () => {
  assert.equal(festivalToday('2026-11-24', DATA, false).festival.name_hi, 'कार्तिक पूर्णिमा')
  assert.equal(festivalToday('2026-11-23', DATA, false), null)
  assert.equal(festivalToday('2026-11-15', DATA, true), null, 'Chhath is far, even with --draft')
  assert.equal(festivalToday('2026-11-08', DATA, false).festival.name_hi, 'दीपावली')
})

test('over the hard limit: the reminder is the LAST thing dropped, and the report names it', async () => {
  const r = await day('2027-01-02', { data: { ...DATA, events: [fair(1)] } })
  const big = { ...r.model, lead: { type: 'theme' }, theme: { kind: 'gyaan', title: 'x', lines: ['क'.repeat(1500)], linkKey: 'sawaal' }, cropLine: { text_hi: 'काम' }, nearby: { lines: ['आसपास'] }, teaser: 'कल' }
  const c = compose(big)
  assert.deepEqual(c.dropped, [...DROP_STEPS, 'mela'])
  assert.ok(!c.text.includes('मेला1'))
  assert.ok(compose(r.model).text.includes('मेला1'))
})

test('KILL SWITCH MORNING_CONTENT=off: no fair, no festival from events.json (the old post)', async () => {
  const r = await day('2027-01-02', { env: { MORNING_CONTENT: 'off' }, data: { ...DATA, events: [fair(1)] } })
  assert.ok(!r.message.includes('मेला1'))
  assert.ok(r.report.includes('mela: OFF'))
  assert.equal(pickMela('2027-01-02', { data: { events: [fair(1)] }, env: { MORNING_CONTENT: ' OFF ' } }), null)
})

test('data: the near fairs have Hindi and English names, a state, a reason and a source', () => {
  const byId = Object.fromEntries(DATA.events.map((e) => [e.id, e]))
  for (const id of ['fair-bharat-agri-tech', 'fair-farmtech-bhopal']) {
    const e = byId[id]
    assert.equal(e.state, 'Madhya Pradesh', id); assert.ok(e.why_hi, id); assert.match(e.source_url, /^https:\/\//, id); assert.ok(e.last_checked, id)
  }
  for (const e of DATA.events.filter((x) => x.kind === 'fair')) assert.ok(e.name_en, e.id)
})
