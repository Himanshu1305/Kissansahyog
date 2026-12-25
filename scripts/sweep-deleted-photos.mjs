#!/usr/bin/env node
// Batch 32 - removes photo files that a delete (listing or account) queued but the phone could not remove (network lost, app closed).
//   node scripts/sweep-deleted-photos.mjs --expect-project-ref <ref> [--dry-run]
// Env: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. Prints counts only, never a path or a key.
// It only touches files that are in listing_photo_deletions AND that listing_photo_deletable() still accepts
// (queued in the last 30 days, not used by any existing listing). A queue row is dropped only after its file was removed.
import { createClient } from '@supabase/supabase-js'
import { pathToFileURL } from 'node:url'

export const MIN_AGE_MS = 10 * 60 * 1000 // the app itself removes the files in the first minutes
export const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000 // same window as listing_photo_deletable()

export async function sweep(db, { dryRun = false, now = Date.now(), limit = 200 } = {}) {
  const { data, error } = await db.from('listing_photo_deletions').select('object_name')
    .lt('queued_at', new Date(now - MIN_AGE_MS).toISOString())
    .gt('queued_at', new Date(now - MAX_AGE_MS).toISOString()).order('queued_at').limit(limit)
  if (error) throw new Error(`reading the queue: ${error.message}`)
  const out = { queued: data.length, removed: 0, skipped: 0 }
  const ok = []
  for (const { object_name: name } of data) {
    const r = await db.rpc('listing_photo_deletable', { p_name: name })
    if (r.error) throw new Error(`checking a photo: ${r.error.message}`)
    if (r.data === true) ok.push(name)
    else out.skipped += 1
  }
  if (dryRun || !ok.length) return { ...out, removable: ok.length }
  // Removing a file that is already gone is not an error; it is simply not in the answer.
  const rm = await db.storage.from('listing-photos').remove(ok)
  if (rm.error) throw new Error(`removing files: ${rm.error.message}`)
  out.removed = (rm.data || []).length
  const del = await db.from('listing_photo_deletions').delete().in('object_name', ok)
  if (del.error) throw new Error(`cleaning the queue: ${del.error.message}`)
  return { ...out, removable: ok.length }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const i = process.argv.indexOf('--expect-project-ref')
  const ref = i > 0 ? process.argv[i + 1] : ''
  if (!url || !key || !ref) { console.error('photo sweep: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and --expect-project-ref are required'); process.exit(1) }
  if (new URL(url).host.split('.')[0] !== ref) { console.error('photo sweep: REFUSED - the database address is not the expected project'); process.exit(1) }
  try {
    const r = await sweep(createClient(url, key, { auth: { persistSession: false } }), { dryRun: process.argv.includes('--dry-run') })
    console.log(`photo sweep: queued ${r.queued}, removable ${r.removable}, removed ${r.removed}, skipped ${r.skipped}`)
  } catch (e) { console.error(`photo sweep: FAILED - ${e.message}`); process.exit(1) }
}
