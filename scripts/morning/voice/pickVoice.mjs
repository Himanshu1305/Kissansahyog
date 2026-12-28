// Batch 31E - which Edge voice reads the post on a given IST date. Looks random, but is a pure function of the date, so
// manual re-runs and the four early tries of one day always agree. Never the same voice more than 3 days in a row.
// Do not change the seed, the anchor or the rule: that would change the voice of past and future days.
import { createHash } from 'node:crypto'
import { addDays } from '../lib/ist.js'

export const ANCHOR = '2026-12-01'
export const MAX_RUN = 3

export const otherVoice = (name) => (name === 'madhur' ? 'swara' : 'madhur')
const raw = (date) => (createHash('sha256').update(`ks-voice-v1:${date}`, 'utf8').digest()[0] % 2 ? 'swara' : 'madhur')

export const isOverride = (env = {}) => env.MORNING_VOICE === 'madhur' || env.MORNING_VOICE === 'swara'

// -> 'madhur' | 'swara'. env.MORNING_VOICE forces one voice (manual tests); any other value is ignored.
export function pickVoice(dateIso, env = {}) {
  if (isOverride(env)) return env.MORNING_VOICE
  if (!(dateIso >= ANCHOR)) return raw(dateIso)
  // replay from the anchor, so the answer for a date can never change
  let last = null, run = 0
  for (let d = ANCHOR; d <= dateIso; d = addDays(d, 1)) {
    let v = raw(d)
    if (v === last && run >= MAX_RUN) v = otherVoice(v)
    run = v === last ? run + 1 : 1
    last = v
  }
  return last
}
