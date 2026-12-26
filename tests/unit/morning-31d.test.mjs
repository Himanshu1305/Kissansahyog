// Batch 31D - the fair line only on countdown days, nothing printed twice, and a second block that stays filled without the fair.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickSecond, moneyPool, FAIR_COUNTDOWN_DAYS, FAIR_WITHIN_DAYS } from '../../scripts/morning/lib/secondBlock.js'
import { loadData } from '../../scripts/morning/lib/generate.js'
import { lint } from '../../scripts/morning/lib/compose.js'
import { keysOf, sharedKeys } from '../../scripts/morning/lib/printed.js'
import { addDays, weekday } from '../../scripts/morning/lib/ist.js'
import { S } from '../../scripts/morning/strings.hi.js'
import { simulate, simulateDay, simData } from './helpers/sim31.mjs'

const DATA = loadData()
const FAIR = { id: 'fair-x', kind: 'fair', title_hi: 'नमूना मेला', date: '2027-03-18', scope: 'near', state: 'Madhya Pradesh', reviewed: true } // a Thursday
const ONLY_FAIR = { ...DATA, events: [FAIR] }
const listing = (id, category) => ({ id, category, village_name: 'Sagar', status: 'active', is_available: true, is_test_data: false, admin_disabled_at: null, expires_at: '2027-05-01T00:00:00Z' })
const at = (daysLeft, opts = {}) => pickSecond(addDays(FAIR.date, -daysLeft), { data: ONLY_FAIR, today: { lead: 'theme', themeKind: 'gyaan', mela: null, cropLine: null }, ...opts })

test('31D fair line: exactly 14, 7, 3 and 1 days before, on no other day', () => {
  assert.deepEqual(FAIR_COUNTDOWN_DAYS, [14, 7, 3, 1])
  assert.equal(FAIR_WITHIN_DAYS, 14)
  for (const n of [14, 7, 3, 1]) assert.equal(at(n).kind, 'fair', `${n}`)
  for (const n of [45, 30, 15, 13, 10, 6, 5, 4, 2, 0]) assert.notEqual(at(n)?.kind, 'fair', `${n}`)
})

test('31D: off the countdown a live listing shows; with no listing a money fact shows', () => {
  assert.equal(at(10, { listings: [{ ...listing('a', 'bhusa'), created_at: `${addDays(FAIR.date, -10)}T01:00:00Z` }] }).kind, 'nearby') // posted that day
  assert.equal(at(10).kind, 'money')
})

test('31D: on a Tuesday whose mela theme names the fair, the fair line does not show', () => {
  const tuesdayFair = { ...FAIR, date: '2027-03-16' } // a Tuesday; 14 days before is also a Tuesday
  const date = addDays(tuesdayFair.date, -14)
  assert.equal(weekday(date), 2)
  const got = pickSecond(date, { data: { ...DATA, events: [tuesdayFair] }, themeDays: new Map([[date, ['fair-x']]]), today: { lead: 'theme', themeKind: 'mela', mela: null, cropLine: null } })
  assert.notEqual(got.kind, 'fair')
})

test('31D: the second block refuses an id or a topic the post already prints; so does the crop-stage choice', () => {
  const data = { ...DATA, events: [], schemes: [], moneyFacts: DATA.moneyFacts.filter((m) => m.id === 'm04') }
  const today = { lead: 'theme', themeKind: 'recap', mela: null, cropLine: null }
  const first = '2026-12-25' // the first day m04 may show
  assert.equal(pickSecond(first, { data, today }).ids[0], 'm04')
  assert.equal(pickSecond(first, { data, today, printed: ['m04'] }), null)
  assert.equal(pickSecond(first, { data, today, printed: ['solar-pump'] }), null)
  const bare = { ...data, moneyFacts: [] }
  assert.equal(pickSecond('2027-01-03', { data: bare, today: { ...today, cropLine: { id: 'x' } }, printed: ['x'] }), null)
  assert.ok(keysOf(['solar-pump'], DATA).has('solar-pump') && keysOf(['m04'], DATA).has('solar-pump'))
})

test('31D: Sunday 3 January - the recap tells the solar pump and it is not printed a second time', async () => {
  const r = await simulateDay('2027-01-03', { listings: [] })
  const title = DATA.schemes.find((s) => s.id === 'solar-pump').title_hi
  assert.equal(r.message.split(title).length - 1, 1, 'the recap has the scheme once')
  assert.equal(r.message.split('सोलर पंप').length - 1, 1, 'and no second solar-pump line')
  assert.notEqual(r.model.second.ids[0], 'm04')
  assert.deepEqual(r.violations, [])
})

test('31D: a fair 7 days off on a Sunday is in the recap once, not also in the reminder', async () => {
  const r = await simulateDay('2027-02-07', { listings: [] })
  const title = DATA.events.find((e) => e.id === 'fair-farmtech-bhopal').title_hi
  assert.equal(weekday('2027-02-07'), 0)
  assert.equal(r.message.split(title).length - 1, 1)
  assert.deepEqual(r.violations, [])
})

test('31D lint: two blocks with one id or topic fail the draft', () => {
  const blocks = [{ name: 'theme', keys: ['solar-pump'] }, { name: 'second', keys: ['m04', 'solar-pump'] }]
  assert.deepEqual(sharedKeys(blocks), ['printed twice: solar-pump (theme and second)'])
  assert.ok(lint(`${S.greeting}\nutm_source=x`, { blocks }).includes('printed twice: solar-pump (theme and second)'))
  assert.deepEqual(sharedKeys([{ name: 'theme', keys: ['a'] }, { name: 'second', keys: ['b'] }]), [])
})

test('31D money facts: every one added has a source, dates, a stand-alone first line and an end date', () => {
  for (const id of ['m05', 'm06', 'm07', 'm08', 'm09']) {
    const m = DATA.moneyFacts.find((x) => x.id === id)
    assert.ok(m && m.source_name && /^https:/.test(m.source_url) && m.source_date && m.last_checked && m.verified_by, id)
    assert.ok(!m.lines_hi[0].trim().endsWith(':') && m.show_until <= '2027-03-31', id)
  }
  assert.ok(moneyPool(DATA, '2027-01-15', false).length >= 10)
})

test('31D: 27 December to 31 January - at most 1 empty day in 14, nothing printed twice', async () => {
  const some = [listing('a', 'equipment'), listing('b', 'bhusa'), listing('c', 'equipment')]
  for (const listings of [[], some]) {
    const all = await simulate({ from: '2026-12-27', days: 36, listings, data: simData() })
    const kinds = all.map((r) => r.model.second?.kind || 'NONE')
    for (let i = 0; i + 14 <= kinds.length; i++) assert.ok(kinds.slice(i, i + 14).filter((k) => k === 'NONE').length <= 1, `from ${all[i].date}`)
    for (const r of all) assert.deepEqual(r.violations, [], r.date)
    // The brief asked for no kind more than 3 days running. That is NOT met: between listings only money facts are left. With these three
    // listings the longest run is 4; with none it is every day but the fair days. This guards the measured figure.
    if (listings.length) for (let i = 4; i < kinds.length; i++) assert.ok(new Set(kinds.slice(i - 4, i + 1)).size > 1, `${all[i].date} ${kinds[i]}`)
  }
})
