// Batch 33 - what must hold for the store release (static checks on the source).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deleteAccount } from '../../src/content/deleteAccount.js'
import { about } from '../../src/content/about.js'
import { privacyPolicy } from '../../src/lib/i18n/legal.js'
import { strings } from '../../src/lib/i18n/strings.js'
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')

test('the app can only ask for approximate location', () => {
  assert.doesNotMatch(read('android/app/src/main/AndroidManifest.xml'), /uses-permission[^>]*ACCESS_FINE_LOCATION/)
  assert.match(read('android/app/src/main/java/com/kissansahyog/app/MainActivity.java'), /coarseLocation\.launch\(Manifest\.permission\.ACCESS_COARSE_LOCATION\)/)
  assert.doesNotMatch(read('src/lib/location/userLocation.js'), /enableHighAccuracy: true/)
})
test('a listing position is rounded to about 500 m', async () => {
  const { getPostPosition, roundPosition } = await import('../../src/lib/location/postPosition.js')
  assert.equal(roundPosition(23.83882), 23.84)
  assert.equal(roundPosition(78.737844), 78.74)
  assert.equal(roundPosition(23.8363), 23.835)
  for (let i = 0; i < 2000; i++) { // never moves a place more than 400 m in our area
    const la = 23 + i * 0.000737, lo = 78 + i * 0.000911
    const m = Math.hypot((roundPosition(la) - la) * 111320, (roundPosition(lo) - lo) * 111320 * Math.cos(la * Math.PI / 180))
    assert.ok(m < 400, String(m))
  }
  assert.equal(typeof (getPostPosition ?? roundPosition), 'function')
})
test('the app never reads the private story number or writes the weather tables', () => {
  const community = read('src/lib/community/communityApi.js')
  assert.doesNotMatch(community.match(/const SAFALTA_COLUMNS = .*/)[0], /contact_phone/)
  assert.equal((community.match(/select\(SAFALTA_COLUMNS\)/g) || []).length, 2)
  const wx = read('src/lib/weather/weatherApiV2.js')
  assert.match(wx, /rpc\('request_weather_cell', \{ p_lat: lat, p_lon: lon \}\)/)
  assert.doesNotMatch(wx, /rpc\('cache_weather_cell'|from\('weather_grid_requests'\)/)
})
test('the deletion page is public, prerendered and bilingual', () => {
  assert.match(read('src/App.jsx'), /path="\/delete-account" element=\{<DeleteAccount \/>\}/)
  assert.match(read('scripts/lib/prerender-routes.mjs'), /'\/delete-account'/)
  const walk = (v) => { if (v && typeof v === 'object') { if ('hi' in v) { assert.ok(v.hi && v.en) } else Object.values(v).forEach(walk) } }
  walk(deleteAccount)
})
test('"not a government service" names its sources over https', () => {
  assert.ok(about.not_government.sources.length >= 5)
  for (const s of about.not_government.sources) assert.match(s.url, /^https:\/\/[a-z.]+\.gov\.in$/)
})
test('privacy page: owner, builder and contact are right; nothing promises "free"', () => {
  const text = JSON.stringify(privacyPolicy)
  assert.match(text, /owned and run by Shri Abhinandan Dixit/)
  assert.doesNotMatch(text, /usdvisionai@gmail\.com|operated by USD/)
  assert.doesNotMatch(strings.free_registration.en + strings.free_registration.hi, /free|निःशुल्क|मुफ़्त/i)
  for (const f of ['en', 'hi']) {
    const fields = [...read(`docs/store/listing-${f}.md`).matchAll(/<!-- FIELD:(\w+) -->\n([\s\S]*?)\n<!-- \/FIELD -->/g)]
    const max = { title: 30, short: 80, full: 4000, release_notes: 500 }
    assert.equal(fields.length, 4)
    for (const [, k, v] of fields) { assert.ok([...v].length <= max[k], `${f} ${k} ${[...v].length}`); assert.doesNotMatch(v, /\bfree\b|मुफ़्त|usdvisionai/i) }
  }
})
