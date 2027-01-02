// App 0.1.5 - block a seller, listings past their last date, Home advice = Weather page advice.
// Run: node --test "tests/unit/*.test.mjs"
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { register } from 'node:module'
import { strings } from '../../src/lib/i18n/strings.js'
import { datesOver, datesLine, todayIst, addDays } from '../../src/lib/listings/listingDates.js'
const store = new Map()
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
globalThis.window = new EventTarget()
const B = await import('../../src/lib/listings/blockedSellers.js')
register('./fixtures/loader-16f.mjs', import.meta.url)
const { getTodayForFarmer } = await import('../../src/lib/today/forFarmer.js')
const { rainVerdict } = await import('../../src/lib/weather/rainVerdict.js')
const rd = (f) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')

test('blocking hides every listing of that person and nobody else; unblocking brings them back', () => {
  const rows = [{ id: 1, user_id: 'a' }, { id: 2, user_id: 'b' }, { id: 3, user_id: 'a' }, { id: 4 }]
  let calls = 0; const off = B.subscribeBlocked(() => { calls++ })
  assert.equal(B.hideBlocked(rows).length, 4)
  B.blockSeller({ id: 'a', category: 'equipment', place: 'X' }); B.blockSeller({ id: 'a' })
  assert.deepEqual(B.hideBlocked(rows).map((r) => r.id), [2, 4])
  assert.equal(B.getBlocked().length, 1); assert.equal(B.getBlocked(), B.getBlocked())
  B.unblockSeller('a')
  assert.equal(B.hideBlocked(rows).length, 4); assert.equal(calls, 2); off()
})
test('a broken or blocked storage never breaks the lists', () => {
  store.set(B.BLOCK_KEY, '{oops'); assert.deepEqual(B.getBlocked(), [])
  const set = localStorage.setItem; localStorage.setItem = () => { throw new Error('full') }
  B.blockSeller({ id: 'z' }); assert.ok(B.isBlocked('z')); localStorage.setItem = set; B.unblockSeller('z'); assert.ok(!B.isBlocked('z'))
})
test('every public list goes through the same filter, and the contact RPC page is replaced', () => {
  const api = rd('src/lib/listings/listingsApi.js')
  assert.equal((api.match(/showable\(data\)/g) || []).length, 5)
  for (const sel of api.match(/\.select\('id,[^']*'\)/g).filter((s) => s.includes('details'))) assert.ok(sel.includes('user_id') && sel.includes('expires_at'), sel)
  assert.match(rd('src/screens/ListingDetail.jsx'), /BlockedNotice[\s\S]*ContactActions listing/)
})
const day = (n) => addDays(todayIst(), n)
const L = (to, expIn, extra = {}) => ({ category: 'equipment', listing_type: 'offer', expires_at: new Date(Date.now() + expIn * 86400000).toISOString(), details: { available_from: day(-8), available_to: to, ...extra } })
test('the last date: today still shows, yesterday does not, open-ended shows', () => {
  assert.equal(datesOver(L(day(0), 22)), false)
  assert.equal(datesOver(L(day(-1), 22)), true)
  assert.equal(datesOver(L(null, 22)), false)
  assert.equal(datesOver(L(day(-1), 22, { available_now: true })), false)
  assert.equal(datesOver({ ...L(day(-1), 22), category: 'transport' }), false)
})
test('renewed after its last date: shown again, without the old dates', () => {
  const r = L(day(-3), 30)
  assert.equal(datesOver(r), false); assert.equal(datesLine(r, 'hi'), null)
  assert.ok(datesLine(L(day(-3), 22), 'hi')) // the owner's own copy still says which dates
})
const t = (lang) => (k) => strings[k]?.[lang] ?? `?${k}`
const hours = (wind, mm = 0) => Array.from({ length: 48 }, (_, i) => ({ time: new Date(Date.now() + 19800000 + i * 3600000).toISOString().slice(0, 13) + ':00', precip_mm: mm, precip_prob: 0, wind_kmh: wind }))
const adv = (weather, lang = 'hi', alert = null) => getTodayForFarmer({ weather, mandi: { rows: [] }, msp: [], alert, t: t(lang) }).advice
test('Home advice says what the Weather page says', () => {
  const days = Array.from({ length: 5 }, (_, i) => ({ date: day(i), precip_mm: 0 }))
  assert.equal(adv({ hourly: hours(5), daily: days }), strings.tf_advice_clear.hi)
  const windy = { hourly: hours(12), daily: days }
  assert.equal(rainVerdict(windy).spray.status, 'caution')
  assert.equal(adv(windy), 'छिड़काव: सावधानी · कटाई / सुखाई: ठीक')
  assert.equal(adv({ hourly: hours(20), daily: days }, 'en'), 'Spraying: Stop · Harvest / drying: OK')
  for (const w of [null, undefined, { fresh: 'expired', hourly: hours(5), daily: days }, { hourly: [], daily: [] }]) assert.equal(adv(w), strings.tf_advice_check.hi)
  assert.equal(adv(windy, 'hi', { level: 'heavy' }), strings.tf_advice_heavy.hi)
})
test('Terms ban obscene and abusive content in both languages; phone menu names may wrap', () => {
  const s = rd('src/lib/i18n/termsContent.js')
  assert.match(s, /अश्लील या यौन सामग्री/); assert.match(s, /Obscene or sexual content/)
  assert.doesNotMatch(rd('src/components/NavBar.jsx').match(/const catBtn[\s\S]{0,120}/)[0], /whitespace-nowrap/)
})
