// Batch 31 (Part C) - one crop-stage line, tied to days after sowing, never a sentence that only shifts its dates.
// An item's window is [sowing_from + das_from, sowing_to + das_to]; it shows on at most max_shows days, spread evenly in it.
import { addDays, daysBetween } from './ist.js'

export const MAX_SHOWS_CAP = 3
export const windowOf = (it) => ({ from: addDays(it.sowing_from, it.das_from), to: addDays(it.sowing_to, it.das_to) })

export function showDays(it) {
  const { from, to } = windowOf(it)
  const len = daysBetween(from, to) + 1
  if (len < 1) return []
  const k = Math.min(it.max_shows || 1, MAX_SHOWS_CAP, len)
  return Array.from({ length: k }, (_, i) => addDays(from, Math.floor(((i + 0.5) * len) / k)))
}

// -> the item to show today, or null. Two items due on one day: the window that closes first wins.
// wet = light rain or more is forecast in the next 48 hours: no irrigation item is shown then (as the old post did).
export function pickCropStage(items, date, { draft = false, wet = false } = {}) {
  const due = (items || []).filter((it) => (it.reviewed === true || draft) && !(wet && it.irrigation) && showDays(it).includes(date))
  due.sort((a, b) => (windowOf(a).to === windowOf(b).to ? (a.id < b.id ? -1 : 1) : windowOf(a).to < windowOf(b).to ? -1 : 1))
  return due[0] || null
}
