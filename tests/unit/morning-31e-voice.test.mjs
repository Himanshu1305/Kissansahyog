import { OLD_DATA_DIR } from './helpers/contentOff.mjs'
// Batch 31E - free Edge voice: date-picked voice, the Python runner wrapper, the provider chain, the "complete" check and
// the workflow. Fakes only: no Python, no network, no real key.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { synthesizeEdge, defaultPython, EDGE_VOICES, EDGE_SCRIPT } from '../../scripts/morning/voice/edge.mjs'
import { pickVoice, otherVoice } from '../../scripts/morning/voice/pickVoice.mjs'
import { makeVoice } from '../../scripts/morning/voice/make.mjs'
import { buildVoiceScript } from '../../scripts/morning/voice/voiceScript.mjs'
import { decide } from '../../scripts/morning/check-complete.mjs'
import { generate, loadData } from '../../scripts/morning/lib/generate.js'
import { loadFixture } from '../../scripts/morning/fixtures.js'
import { addDays } from '../../scripts/morning/lib/ist.js'

const KEY = 'sk_FAKE_KEY_1234567890'
const dir = () => mkdtempSync(join(tmpdir(), 'v31e-'))
const days = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i))

// ---- the pick
// The first 30 days are history: M = madhur, S = swara, from 2026-12-01. If this changes, past picks changed.
const FIRST_30 = days('2026-12-01', 30).map((d) => pickVoice(d)[0].toUpperCase()).join('')
test('pickVoice: same date same voice; the first 30 days never change', () => {
  assert.equal(FIRST_30, 'SSMSSSMMMSMSSMSMSMMMSSSMSSSMMM')
  for (const d of days('2026-12-01', 30)) assert.equal(pickVoice(d), pickVoice(d))
})

test('pickVoice: both voices, never 4 in a row over 400 days, close to even over 60 and 400 days', () => {
  for (const n of [60, 400]) {
    const picks = days('2026-12-01', n).map((d) => pickVoice(d))
    const m = picks.filter((p) => p === 'madhur').length
    assert.ok(picks.every((p) => p === 'madhur' || p === 'swara'))
    assert.ok(m / n > 0.38 && m / n < 0.62, `${m} of ${n}`)
    for (let i = 3; i < n; i++) assert.ok(!(picks[i] === picks[i - 1] && picks[i] === picks[i - 2] && picks[i] === picks[i - 3]), `4 in a row at day ${i}`)
    assert.ok(picks.some((p, i) => i && p === picks[i - 1]), 'not strictly alternating')
  }
  assert.equal(otherVoice('madhur'), 'swara'); assert.equal(otherVoice('swara'), 'madhur')
})

test('MORNING_VOICE forces a voice; junk is ignored', () => {
  for (const d of days('2026-12-01', 10)) {
    assert.equal(pickVoice(d, { MORNING_VOICE: 'swara' }), 'swara')
    assert.equal(pickVoice(d, { MORNING_VOICE: 'madhur' }), 'madhur')
    for (const junk of ['', 'raju', 'SWARA', ' madhur']) assert.equal(pickVoice(d, { MORNING_VOICE: junk }), pickVoice(d))
  }
})

// ---- synthesizeEdge
const TEXT = 'नमस्ते किसान भाइयो गुप्त पाठ'
const fakeRunner = ({ kb = 60, result = { code: 0 }, write = true } = {}) => {
  const seen = {}
  const f = async (o) => {
    Object.assign(seen, o)
    const at = (k) => o.args[o.args.indexOf(k) + 1]
    seen.dir = dirname(at('--out'))
    seen.text = readFileSync(at('--text-file'), 'utf8')
    if (write) writeFileSync(at('--out'), Buffer.alloc(kb * 1024, 1))
    return { stderr: '', error: null, timedOut: false, ...result }
  }
  f.seen = seen
  return f
}

test('synthesizeEdge: success; text goes by file, never on the command line; temp files removed', async () => {
  const f = fakeRunner()
  const r = await synthesizeEdge({ text: TEXT, voice: EDGE_VOICES.swara, runner: f, pythonCmd: ['py', '-3'] })
  assert.ok(r.ok && r.mp3.length === 60 * 1024)
  assert.equal(f.seen.cmd, 'py'); assert.deepEqual(f.seen.args.slice(0, 4), ['-3', EDGE_SCRIPT, '--voice', 'hi-IN-SwaraNeural'])
  assert.equal(f.seen.text, TEXT); assert.ok(!f.seen.args.join(' ').includes('नमस्ते'))
  assert.ok(!existsSync(f.seen.dir))
})

test('synthesizeEdge: every failure is { ok:false, reason } with no text, key or url, and temp files are removed', async () => {
  const cases = {
    empty: fakeRunner({ kb: 0 }), small: fakeRunner({ kb: 5 }), big: fakeRunner({ kb: 1100 }), noFile: fakeRunner({ write: false }),
    timeout: fakeRunner({ result: { code: null, timedOut: true } }),
    processError: fakeRunner({ result: { code: 1, stderr: 'noise\nfailed: ClientError: 403 wss://speech.example/x?token=abc\n' } }),
    noPython: fakeRunner({ result: { code: null, error: Object.assign(new Error('spawn py ENOENT'), { code: 'ENOENT' }) } }),
    throws: async () => { throw new Error('boom') },
  }
  for (const [name, runner] of Object.entries(cases)) {
    const r = await synthesizeEdge({ text: TEXT, voice: EDGE_VOICES.madhur, runner })
    assert.equal(r.ok, false, name)
    assert.ok(r.reason && !r.reason.includes('गुप्त') && !r.reason.includes('://'), `${name}: ${r.reason}`)
    if (runner.seen) assert.ok(!existsSync(runner.seen.dir), `${name}: temp dir left`)
  }
  assert.equal((await synthesizeEdge({ text: '', voice: 'x', runner: cases.small })).ok, false)
})

test('python command: VOICE_PYTHON, else py -3 on Windows, else python3', () => {
  assert.deepEqual(defaultPython({ VOICE_PYTHON: 'C:/Py/python.exe' }, 'win32'), ['C:/Py/python.exe'])
  assert.deepEqual(defaultPython({}, 'win32'), ['py', '-3'])
  assert.deepEqual(defaultPython({}, 'linux'), ['python3'])
})

// ---- the chain
const model = async () => {
  const fx = loadFixture('normal')
  return (await generate({ date: fx.date, data: loadData(OLD_DATA_DIR), loaders: { weather: async () => fx.weather, mandi: async () => ({ rows: fx.rows, flag: 'fixture' }) } })).model
}
const SAVE = { url: 'https://example.invalid', key: 'anon', secret: 'shh-secret', date: '2026-12-05' }
function world({ stored = null } = {}) {
  const f = async (url, init) => {
    const u = String(url)
    if (u.includes('elevenlabs')) { f.eleven++; const b = Buffer.alloc(60 * 1024, 2); return { ok: true, status: 200, headers: { get: () => 'audio/mpeg' }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) } }
    const res = (b) => ({ status: 200, text: async () => JSON.stringify(b) })
    if (u.endsWith('morning_post_context')) return res({ ok: true, today: { voice_sha256: stored } })
    f.saved = JSON.parse(init.body)
    return res({ ok: true })
  }
  f.eleven = 0; f.saved = null
  return f
}
const edgeFake = (failing = []) => {
  const f = async ({ voice }) => { f.calls.push(voice); return failing.includes(voice) ? { ok: false, reason: 'Edge failed (403)' } : { ok: true, mp3: Buffer.alloc(40 * 1024, 3) } }
  f.calls = []
  return f
}
const PICK = EDGE_VOICES[pickVoice(SAVE.date)], OTHER = EDGE_VOICES[otherVoice(pickVoice(SAVE.date))]
const run = async (o) => makeVoice({ model: await model(), outDir: dir(), save: SAVE, env: {}, ...o })

test('chain: Edge works - the day\'s voice, saved with provider and pick', async () => {
  const f = world(), edge = edgeFake()
  const r = await run({ edge, fetchImpl: f, env: { ELEVENLABS_API_KEY: KEY } })
  assert.deepEqual(edge.calls, [PICK]); assert.equal(f.eleven, 0)
  assert.deepEqual([f.saved.p_meta.provider, f.saved.p_meta.model, f.saved.p_meta.voice_id, f.saved.p_meta.voice_pick], ['edge', 'edge-tts', PICK, 'date'])
  assert.equal(f.saved.p_meta.sha256, r.script.sha256)
  assert.ok(r.line.includes(`\nvoice: edge ${PICK} (picked by date)`) && r.line.includes('voice saved'))
  const o = world(); const forced = await run({ edge: edgeFake(), fetchImpl: o, env: { MORNING_VOICE: 'swara' } })
  assert.equal(o.saved.p_meta.voice_pick, 'override'); assert.ok(forced.line.includes('hi-IN-SwaraNeural (set by MORNING_VOICE)'))
})

test('chain: first voice fails -> the other voice', async () => {
  const f = world(), edge = edgeFake([PICK])
  const r = await run({ edge, fetchImpl: f })
  assert.deepEqual(edge.calls, [PICK, OTHER]); assert.equal(f.saved.p_meta.voice_id, OTHER)
  assert.ok(r.line.includes(`voice: edge ${OTHER} (fallback: ${PICK}: `))
})

test('chain: both Edge voices fail - ElevenLabs only with a key, else no voice and no throw', async () => {
  const both = [PICK, OTHER]
  const none = world(); const r1 = await run({ edge: edgeFake(both), fetchImpl: none })
  assert.equal(none.eleven, 0); assert.equal(none.saved, null); assert.equal(r1.mp3, undefined)
  assert.ok(r1.line.includes('voice: none (') && r1.line.includes('no ELEVENLABS_API_KEY'))
  const f = world(); const r2 = await run({ edge: edgeFake(both), fetchImpl: f, env: { ELEVENLABS_API_KEY: KEY } })
  assert.equal(f.eleven, 1); assert.equal(f.saved.p_meta.provider, 'elevenlabs'); assert.ok(r2.line.includes('voice: elevenlabs ') && !r2.line.includes(KEY))
})

test('chain: the same script already stored (by any provider) -> nothing is synthesized', async () => {
  const sha = buildVoiceScript(await model()).sha256
  const f = world({ stored: sha }), edge = edgeFake()
  const r = await run({ edge, fetchImpl: f, env: { ELEVENLABS_API_KEY: KEY } })
  assert.deepEqual(edge.calls, []); assert.equal(f.eleven, 0); assert.ok(r.line.includes('no new call') && r.line.includes('voice: kept the stored one'))
})

// ---- complete?
test('check-complete: no key needed; no voice = not complete; any stored voice + video = complete; doubt = run', async () => {
  const env = { SUPABASE_URL: 'https://x.example', SUPABASE_ANON_KEY: 'a', MORNING_POST_SECRET: 's' }
  const ask = (today) => decide({ eventName: 'schedule', env, fetchImpl: async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ ok: true, today }) }) })
  assert.equal((await ask({ voice_sha256: null, has_video: false })).complete, false)
  assert.equal((await ask({ voice_sha256: 'abc', has_video: true })).complete, true)
  assert.equal((await decide({ eventName: 'schedule', env, fetchImpl: async () => { throw new Error('down') } })).complete, false)
})

// ---- workflow (the repo has no YAML parser; the file was also parsed with PyYAML for the batch report)
test('workflow: edge-tts install step, guarded, non-fatal, before the make step; ElevenLabs env kept', () => {
  const wf = readFileSync('.github/workflows/morning-post.yml', 'utf8').replace(/\r\n/g, '\n')
  assert.ok(!wf.includes('\t'))
  const steps = wf.split(/\n {6}- (?=\S)/).slice(1)
  const i = steps.findIndex((s) => s.includes('python3 -m pip install --quiet --upgrade edge-tts'))
  const g = steps.findIndex((s) => s.includes('npm run morning -- --save'))
  assert.ok(i > 1 && i < g)
  assert.match(steps[i], /if: steps\.check\.outputs\.complete != 'true'/)
  assert.match(steps[i], /continue-on-error: true/)
  assert.match(steps[g], /ELEVENLABS_API_KEY: \$\{\{ secrets\.ELEVENLABS_API_KEY \}\}/)
  assert.ok(!/setup-python/.test(wf))
})
