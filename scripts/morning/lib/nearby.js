// Batch 31 (Part E) - "apne aaspaas": one or two real, live listings as "category - place"; any weekday since Batch 31C (secondBlock.js).
// Read through the same public table the Browse page reads. Only a category and a place from data/morning/places.json are ever shown:
// no text a user typed, no phone, no name.
import { S, fmt } from '../strings.hi.js'

export const NEARBY_MAX = 2
const COLUMNS = 'id,category,village_name,status,expires_at,is_available,is_test_data,admin_disabled_at,created_at'

export async function loadListings({ url, key, date, fetchImpl = fetch }) {
  if (!url || !key) return []
  const q = `listings?select=${COLUMNS}&status=eq.active&is_available=eq.true&is_test_data=eq.false&admin_disabled_at=is.null&expires_at=gt.${date}T23:59:59Z&order=created_at.desc&limit=60`
  const r = await fetchImpl(`${url}/rest/v1/${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  if (!r.ok) throw new Error(`http ${r.status}`)
  return r.json()
}

// the same rules again here, so a wrong query can never publish an expired, disabled or test listing
export const isLive = (l, date) => l.status === 'active' && l.is_available === true && l.is_test_data === false && !l.admin_disabled_at && typeof l.expires_at === 'string' && l.expires_at.slice(0, 10) > date

const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ')

export function pickNearby(listings, places, date, { skipCategories = new Set() } = {}) {
  const seen = new Set(), rows = []
  for (const l of listings || []) {
    if (!isLive(l, date)) continue
    const place = (places || []).find((p) => [p.name_hi, ...(p.aliases || [])].some((a) => norm(a) === norm(l.village_name)))
    const category = S.listingCategory[l.category]
    if (!place || !category || seen.has(l.category) || skipCategories.has(l.category)) continue
    seen.add(l.category)
    rows.push({ id: l.id, category: l.category, line: fmt(S.nearbyLine, { category, place: place.name_hi }) })
    if (rows.length === NEARBY_MAX) break
  }
  if (!rows.length) return null
  // a single line stands alone with its emoji; two or more get the heading
  const lines = rows.length > 1 ? [S.nearbyHeading, ...rows.map((r) => r.line)] : [fmt(S.secondNearbyOne, { line: rows[0].line })]
  return { lines, ids: rows.map((r) => r.id), categories: rows.map((r) => r.category) }
}
