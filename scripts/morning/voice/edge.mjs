// Batch 31E - free Microsoft Edge neural voices for the morning voice note (edge_tts.py does the speech). Same shape as
// elevenlabs.mjs: synthesizeEdge() returns { ok:true, mp3 } or { ok:false, reason } and never throws. No key is needed.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describeError, MIN_BYTES, MAX_BYTES, TIMEOUT_MS } from './elevenlabs.mjs'

export const EDGE_VOICES = { madhur: 'hi-IN-MadhurNeural', swara: 'hi-IN-SwaraNeural' }
export const EDGE_SCRIPT = fileURLToPath(new URL('./edge_tts.py', import.meta.url))

export function defaultPython(env = process.env, platform = process.platform) {
  if (env.VOICE_PYTHON) return [env.VOICE_PYTHON]
  return platform === 'win32' ? ['py', '-3'] : ['python3']
}

// Runs the Python script, no shell. -> { code, stderr, error, timedOut }. The child never gets the keys or the secret.
export function spawnPython({ cmd, args, timeoutMs }) {
  return new Promise((resolve) => {
    const env = { ...process.env, PYTHONIOENCODING: 'utf-8' }
    for (const k of ['ELEVENLABS_API_KEY', 'MORNING_POST_SECRET', 'RESEND_API_KEY']) delete env[k]
    let p
    try { p = spawn(cmd, args, { env, stdio: ['ignore', 'ignore', 'pipe'] }) } catch (error) { return resolve({ code: null, stderr: '', error }) }
    let stderr = ''
    let timer = null
    const done = (r) => { clearTimeout(timer); resolve({ stderr, error: null, timedOut: false, ...r }) }
    // answer at once on timeout: a pip child can keep the pipe open, so 'close' may come much later
    timer = setTimeout(() => { try { p.kill('SIGKILL') } catch { /* gone */ } p.stderr.destroy(); p.unref(); done({ code: null, timedOut: true }) }, timeoutMs)
    p.stderr.on('data', (d) => { stderr = (stderr + d).slice(-2000) })
    p.on('error', (error) => done({ code: null, error }))
    p.on('close', (code) => done({ code }))
  })
}

const lastLine = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean).pop() || ''
const clean = (s) => s.replace(/\w+:\/\/\S+/g, '<url>').slice(0, 160)

// opts: { text, voice, runner, timeoutMs, pythonCmd (string or [command, ...args]) }
export async function synthesizeEdge({ text, voice, runner = spawnPython, timeoutMs = TIMEOUT_MS, pythonCmd } = {}) {
  let dir = null
  try {
    if (!text || !voice) return { ok: false, reason: 'no text or voice' }
    const [cmd, ...pre] = pythonCmd ? [pythonCmd].flat() : defaultPython()
    dir = mkdtempSync(join(tmpdir(), 'ks-edge-'))
    const textFile = join(dir, 'text.txt'), out = join(dir, 'voice.mp3')
    writeFileSync(textFile, text, 'utf8')
    const r = await runner({ cmd, args: [...pre, EDGE_SCRIPT, '--voice', voice, '--text-file', textFile, '--out', out], timeoutMs })
    if (r.timedOut) return { ok: false, reason: `Edge did not answer in ${Math.round(timeoutMs / 1000)} s` }
    if (r.error) return { ok: false, reason: r.error.code === 'ENOENT' ? 'Python is not installed on this machine' : `Python could not start (${clean(describeError(r.error))})` }
    if (r.code !== 0) return { ok: false, reason: `Edge failed (${clean(lastLine(r.stderr)) || `exit ${r.code}`})` }
    let mp3
    try { mp3 = readFileSync(out) } catch { return { ok: false, reason: 'Edge made no audio file' } }
    if (mp3.length < MIN_BYTES || mp3.length > MAX_BYTES) return { ok: false, reason: `audio is ${Math.round(mp3.length / 1024)} KB, outside the accepted 20 KB to 1 MB` }
    return { ok: true, mp3 }
  } catch (e) {
    return { ok: false, reason: `Edge voice failed (${clean(describeError(e))})` }
  } finally {
    if (dir) try { rmSync(dir, { recursive: true, force: true }) } catch { /* temp files only */ }
  }
}
