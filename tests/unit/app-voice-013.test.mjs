// App 0.1.3 - the app must never record in the WebView (it closed the whole app on a real phone).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const rd = (f) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')

test('the app asks for no microphone permission and can see the phone voice box', () => {
  const m = rd('android/app/src/main/AndroidManifest.xml')
  assert.doesNotMatch(m, /uses-permission[^>]*(RECORD_AUDIO|MODIFY_AUDIO_SETTINGS)/)
  assert.match(m, /<queries>[\s\S]*android\.speech\.action\.RECOGNIZE_SPEECH[\s\S]*<\/queries>/)
})
test('the voice plugin is registered before the bridge is built', () => {
  const a = rd('android/app/src/main/java/com/kissansahyog/app/MainActivity.java')
  assert.ok(a.indexOf('registerPlugin(KsVoicePlugin.class)') > 0)
  assert.ok(a.indexOf('registerPlugin(KsVoicePlugin.class)') < a.indexOf('super.onCreate('))
})
test('in the app the voice mode is native or none, never a WebView recording', () => {
  const v = rd('src/lib/voice/voiceSearch.js')
  const body = v.slice(v.indexOf('export async function resolveVoiceMode'))
  assert.match(body, /if \(isNative\(\)\) return \(await nativeVoiceAvailable\(\)\) \? 'native' : 'none'/)
  assert.ok(body.indexOf('isNative()') < body.indexOf('mediaRecorderUsable()'))
})
test('version in build.gradle and in the Android checks match', () => {
  const g = rd('android/app/build.gradle'); const e = rd('scripts/android/expected.mjs')
  assert.equal(g.match(/versionCode (\d+)/)[1], e.match(/VERSION_CODE = '(\d+)'/)[1])
  assert.equal(g.match(/versionName "([^"]+)"/)[1], e.match(/VERSION_NAME = '([^']+)'/)[1])
})
test('results open once, after the person has finished speaking', () => {
  const b = rd('src/components/VoiceSearchButton.jsx')
  assert.match(b, /rec\.onend = \(\) => \{\s*setActive\(false\)\s*if \(heard\) done\(heard\)/)
  const s = rd('src/components/SearchBar.jsx')
  assert.equal((s.match(/<VoiceSearchButton/g) || []).length, (s.match(/onFinal=\{go\}/g) || []).length)
  assert.match(rd('src/screens/Search.jsx'), /onFinal=\{setQuery\}/)
})
