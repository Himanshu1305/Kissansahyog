// Batch 31 Part A - runway warning (A1), MSP date (A3), one weather line for the division (A4), one tagged link (A6), provider label (A7).
import { buildAdvice } from '../../scripts/morning/lib/advice.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runway, RUNWAY_WARN_DAYS, auditData, auditWarnings } from '../../scripts/morning/lib/freshness.js'
import { compose, linkFor, weatherBlock, lint } from '../../scripts/morning/lib/compose.js'
import { divisionWeather } from '../../scripts/morning/lib/division.js'
import { buildLink } from '../../scripts/morning/lib/links.js'
import { generate, loadData } from '../../scripts/morning/lib/generate.js'
import { PROVIDER_NAME } from '../../scripts/morning/lib/weather.js'
import { loadFixture } from '../../scripts/morning/fixtures.js'
import { S } from '../../scripts/morning/strings.hi.js'

const DATA = loadData()
const day = async (date, { loaders = {}, data = DATA } = {}) => {
  const fx = loadFixture('normal', date)
  return generate({ date, data, nowIso: `${date}T01:00:00Z`, env: {}, loaders: { weather: async () => fx.weather, mandi: async () => ({ rows: fx.rows, flag: 'fixture' }), ...loaders } })
}
const dist = (mins) => mins.map((tmin, i) => ({ id: `d${i}`, nameHi: `ज़िला${i}`, available: true, today: { level: 'dry', tmin, tmax: 24 }, tomorrow: 'dry' }))
const withDistricts = async (mins) => ({ ...(await day('2026-12-28')).model, districts: dist(mins) })

test('A1: a calendar with less than 21 days left is warned (the code warns from 30, which is stricter)', () => {
  assert.ok(RUNWAY_WARN_DAYS >= 21)
  const data = { schemes: [{ id: 'x', show_from: '2026-12-01', show_until: '2027-01-10', verified: true }] }
  assert.match(auditWarnings(auditData(data, '2026-12-24')).join('\n'), /scheme-calendar/)
  assert.doesNotMatch(auditWarnings(auditData(data, '2026-11-01')).join('\n'), /scheme-calendar\.json.*(left|days)/)
  assert.equal(typeof runway, 'function')
})

test('A1: the shipped scheme and money files run to 31 March 2027 or later', () => {
  for (const [name, list] of [['schemes', DATA.schemes], ['money', DATA.moneyFacts]]) {
    assert.ok(list.filter((x) => x.verified === true || x.reviewed === true).some((x) => x.show_until >= '2027-03-31'), name)
  }
})

test('A3: the MSP date is 30 September 2026 in the data and on the site, never 1 October', () => {
  for (const f of ['data/morning/money-facts.json', 'data/morning/gyaan.json', 'data/morning/msp-reference.json', 'src/content/kamPani.js']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /1 अक्तूबर 2026|1 अक्टूबर 2026|1 October 2026|1 Oct 2026/, f)
  }
  assert.equal(DATA.moneyFacts.find((m) => m.id === 'm01').source_date, '2026-09-30')
  assert.equal(DATA.gyaan.find((g) => g.id === 'k01').source_date, '2026-09-30')
  assert.match(readFileSync('data/morning/msp-reference.json', 'utf8'), /pib\.gov\.in/)
})

test('A4: a dry day is one line with sky and the real minimum and maximum; no district lines', async () => {
  const r = await day('2026-12-28', { loaders: { districts: async () => [] } })
  const block = weatherBlock(await withDistricts([9, 10, 11]))
  assert.equal(block.split('\n').length, 2, 'Batch 31F: heading and the weather line, no filler sentence')
  assert.ok(block.includes('9') && block.includes('24'))
  assert.ok(!block.includes('ज़िला'), 'a spread under 4 degrees names no district')
  assert.ok(!r.message.includes(S.districtHeading))
})

test('A4: a spread of 4 degrees names the coldest district; 3 does not', async () => {
  assert.equal(divisionWeather(await withDistricts([6, 10])).coldest.id, 'd0')
  assert.ok(weatherBlock(await withDistricts([6, 10])).includes('ज़िला0'))
  assert.equal(divisionWeather(await withDistricts([7, 10])).coldest, null)
})

test('A4: the frost line at 4 degrees or below, not at 5; it names a risk and never IMD', async () => {
  const block = async (mins) => { const m = await withDistricts(mins); return weatherBlock({ ...m, advice: buildAdvice(m, DATA.weatherAdvice) }) }
  const at4 = await block([4, 9]), at5 = await block([5, 9])
  assert.ok(at4.includes('पाले का खतरा')); assert.ok(!at5.includes('पाले का खतरा'))
  assert.doesNotMatch(at4, /IMD|आईएमडी|मौसम विभाग/)
})

test('A4: a supplied official warning is shown and leads the link; without one there is no warning line', async () => {
  const warn = await day('2026-12-28', { loaders: { warnings: async () => ({ text_hi: 'परीक्षण चेतावनी', source_name: 'test' }) } })
  assert.ok(warn.message.includes('परीक्षण चेतावनी'))
  assert.ok(warn.message.includes('kissansahyog.com/mausam?') && warn.message.includes('utm_campaign=morning_warning'))
  assert.match(warn.report, /official warning: supplied/)
  const none = await day('2026-12-28')
  assert.match(none.report, /official warning: none supplied/)
})

test('A6: exactly one link, tagged by what leads the post', async () => {
  for (const d of ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']) {
    const r = await day(d), links = r.message.match(/kissansahyog\.com\S*/g)
    assert.equal(links.length, 1, d)
    const { key, lead } = linkFor(r.model)
    assert.equal(links[0], buildLink({ key, lead, date: d }), d)
    assert.match(links[0], new RegExp(`\\?utm_source=whatsapp&utm_medium=channel&utm_campaign=morning_${lead}&utm_content=${d.replaceAll('-', '')}$`), d)
    assert.deepEqual(lint(r.message), [], d)
  }
  assert.ok(compose)
})

test('A7: the weather provider label states the licence limit', () => {
  assert.equal(PROVIDER_NAME, 'open-meteo (free tier, non-commercial use only; switch to the paid API Standard plan the day the first ad, sponsored listing or fee goes live)')
  assert.ok(readFileSync('KNOWN_ISSUES.md', 'utf8').includes('non-commercial'))
})

test('A6 and the content rules: every message from 25 Dec to 31 Mar passes lint with the shipped data', async () => {
  const bad = []
  for (let ms = Date.parse('2026-12-25'); ms <= Date.parse('2027-03-31'); ms += 86400000) {
    const d = new Date(ms).toISOString().slice(0, 10), r = await day(d)
    if (r.violations.length) bad.push(`${d}: ${r.violations.join(', ')}`)
  }
  assert.deepEqual(bad, [])
})
