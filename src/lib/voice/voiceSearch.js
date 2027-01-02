// Voice-search capability helpers. Two paths:
//  1) Web Speech API (SpeechRecognition) — free, client-side, no key. Primary path.
//  2) Gemini transcribe fallback via the /transcribe Pages Function — only for browsers
//     WITHOUT SpeechRecognition (Safari/Firefox), and only when the server has a key AND
//     MediaRecorder can produce a Gemini-supported audio format.
//
// The Gemini key is NEVER exposed to the browser: the client only ever talks to the
// same-origin /transcribe function, which holds the key server-side.

import { apiUrl } from '../apiBase'
import { isNative } from '../native'

// --- Transcript clean-up ---
// Speech engines and the Gemini fallback sometimes return wrapping quotes, a trailing
// sentence mark, or stray whitespace. A search query wants none of that. Keep it
// conservative: collapse whitespace, strip surrounding quotes, drop a single trailing
// danda/full-stop. Never alter the words themselves.
export function cleanTranscript(raw) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim()
  s = s.replace(/^["'“”‘’`]+/, '').replace(/["'“”‘’`]+$/, '').trim()
  s = s.replace(/[\u0964.]+$/, '').trim()
  return s
}

// --- Web Speech API detection ---
export function getSpeechRecognition() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}
export function speechRecognitionSupported() {
  // Batch 8B: Android's WebView exposes webkitSpeechRecognition, but it cannot recognise speech
  // (WebView has no speech service). In the app only the /transcribe fallback is usable, and the
  // mic is shown only when that reports it is configured. Website unchanged.
  // App 0.1.3: the app no longer records in the WebView either - see the native voice box below.
  if (isNative()) return false
  return !!getSpeechRecognition()
}

// --- MediaRecorder detection + a Gemini-supported mime type ---
// Chrome/Android → audio/webm (Opus). Safari → audio/mp4 (AAC). Gemini's transcribe
// input list includes webm; mp4/m4a/aac are AAC-family and accepted in practice, but we
// flag mp4 as the less-certain path (see docs/review) since Safari is exactly the target
// browser here and its MediaRecorder history is inconsistent.
export function recorderMimeType() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') return null
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']
  for (const m of candidates) {
    try {
      if (window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(m)) return m
    } catch { /* ignore */ }
  }
  // Some browsers support MediaRecorder without isTypeSupported — let the default be used.
  return window.MediaRecorder ? '' : null
}
export function mediaRecorderUsable() {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    recorderMimeType() !== null
  )
}

// --- Probe the fallback function for whether a key is configured (no cost, no key leak).
// Cached for the session so we probe at most once.
let _probe = null
export async function transcribeConfigured() {
  if (_probe) return _probe
  _probe = (async () => {
    try {
      const res = await fetch(apiUrl('/transcribe'), { method: 'GET' })
      if (!res.ok) return false
      const j = await res.json()
      return !!j.configured
    } catch {
      return false
    }
  })()
  return _probe
}

// --- App only: Android's own voice box (KsVoicePlugin.java) ---
// The plugin object is used inside these functions and never returned from an async one: it is a Proxy, and
// awaiting it would be taken for a promise.
let _core = null
const core = () => (_core ||= import('@capacitor/core').then(({ registerPlugin }) => ({ plugin: registerPlugin('KsVoice') })))
export async function nativeVoiceAvailable() {
  try {
    const { plugin } = await core()
    return (await plugin.available())?.available === true
  } catch {
    return false
  }
}
// -> { status: 'ok' | 'nomatch' | 'cancelled' | 'unavailable', text }
export async function nativeListen(lang, prompt) {
  try {
    const { plugin } = await core()
    const r = await plugin.listen({ lang, prompt })
    const text = cleanTranscript(r?.text)
    return { status: r?.status === 'ok' && !text ? 'nomatch' : r?.status || 'unavailable', text }
  } catch {
    return { status: 'unavailable', text: '' }
  }
}

// Decide which voice mode a given browser should offer:
//   'native' (app) | 'webspeech' | 'gemini' | 'none'
export async function resolveVoiceMode() {
  // The app never falls back to recording in the WebView: that closed the whole app on a real phone.
  if (isNative()) return (await nativeVoiceAvailable()) ? 'native' : 'none'
  if (speechRecognitionSupported()) return 'webspeech'
  // Unsupported browser: only offer the Gemini fallback if BOTH the server has a key
  // and this browser can actually record a usable format — otherwise no mic at all.
  if (!mediaRecorderUsable()) return 'none'
  const configured = await transcribeConfigured()
  return configured ? 'gemini' : 'none'
}
