// App 0.1.5 - "Block this seller" (Google Play asks every app where people post for a way to block a person, next to Report).
// The list lives only on this phone / browser: no account needed, nothing is sent, the seller is not told. Every place that
// shows listings passes its rows through hideBlocked(). Entries: { id: user_id, category, place, at } (never a name or number).
export const BLOCK_KEY = 'ks_blocked_sellers_v1'
export const BLOCK_EVENT = 'ks-blocked-sellers'
const MAX = 500
let memory = null // used when storage is blocked: lasts until the page is closed
let cacheRaw, cacheList = []

const clean = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && x.id) : [])

// The same array is returned while nothing changed (useSyncExternalStore needs that).
export function getBlocked() {
  let raw
  try { raw = localStorage.getItem(BLOCK_KEY) } catch { return memory || cacheList }
  if (memory) return memory
  if (raw === cacheRaw) return cacheList
  cacheRaw = raw
  try { cacheList = clean(JSON.parse(raw || '[]')) } catch { cacheList = [] }
  return cacheList
}

function save(list) {
  memory = null
  try { localStorage.setItem(BLOCK_KEY, JSON.stringify(list)) } catch { memory = list }
  try { window.dispatchEvent(new Event(BLOCK_EVENT)) } catch { /* not in a browser */ }
}

export const isBlocked = (userId, list = getBlocked()) => !!userId && list.some((x) => x.id === userId)

export function blockSeller({ id, category = null, place = null }, now = Date.now()) {
  if (!id || isBlocked(id)) return
  save([{ id, category, place, at: now }, ...getBlocked()].slice(0, MAX))
}
export function unblockSeller(id) {
  save(getBlocked().filter((x) => x.id !== id))
}

// Rows need user_id. Rows without one are kept.
export function hideBlocked(rows, list = getBlocked()) {
  if (!list.length) return rows || []
  const ids = new Set(list.map((x) => x.id))
  return (rows || []).filter((r) => !ids.has(r.user_id))
}

export function subscribeBlocked(fn) {
  const onStorage = (e) => { if (!e.key || e.key === BLOCK_KEY) fn() }
  window.addEventListener(BLOCK_EVENT, fn)
  window.addEventListener('storage', onStorage)
  return () => { window.removeEventListener(BLOCK_EVENT, fn); window.removeEventListener('storage', onStorage) }
}
