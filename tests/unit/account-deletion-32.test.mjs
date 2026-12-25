// Batch 32 - account deletion: source checks of the app and the SQL, and the leftover-photo sweep against a fake database.
// The SQL itself is proven on a scratch Postgres by docs/review/batch32/sql-test.sql.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sweep, MIN_AGE_MS, MAX_AGE_MS } from '../../scripts/sweep-deleted-photos.mjs'

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')

test('delete_account always checks the presented session, before it changes anything', () => {
  const sql = read('supabase/migrations/0081_account_deletion.sql')
  const body = sql.slice(sql.indexOf('as $$'), sql.lastIndexOf('$$;'))
  const guard = body.indexOf("raise exception 'not_authenticated'")
  assert.ok(guard > 0 && guard < body.search(/delete from|update public/))
  assert.match(body, /s\.user_id = p_actor_id/)
  assert.match(body, /delete from auth\.users where id = v_p\.auth_uid/)
  assert.doesNotMatch(sql, /(update|insert into) public\.site_settings/)
})

test('the app removes the returned photos and only then logs out', () => {
  const src = read('src/lib/auth/authService.js')
  const fn = src.slice(src.indexOf('export async function deleteAccount'))
  const order = ["rpc('delete_account'", 'throw toAppError', 'removeListingPhotos(paths)', 'logout()'].map((s) => fn.indexOf(s))
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), String(order))
  assert.match(read('src/screens/Profile.jsx'), /delete-account-error/)
})

function fakeDb({ rows, deletable, removeError = null }) {
  const calls = { filters: [], removed: null, cleaned: null }
  const q = {
    select: () => q, order: () => q,
    lt: (c, v) => { calls.filters.push(['lt', c, v]); return q },
    gt: (c, v) => { calls.filters.push(['gt', c, v]); return q },
    limit: async () => ({ data: rows.map((object_name) => ({ object_name })), error: null }),
    delete: () => ({ in: async (_c, list) => { calls.cleaned = list; return { error: null } } }),
  }
  return { calls, from: () => q, rpc: async (_f, a) => ({ data: deletable.includes(a.p_name), error: null }),
    storage: { from: () => ({ remove: async (l) => { calls.removed = l; return { data: removeError ? null : l.map((name) => ({ name })), error: removeError } } }) } }
}

test('sweep removes only accepted files, in the 10 minute - 30 day window', async () => {
  const db = fakeDb({ rows: ['a', 'used', 'b'], deletable: ['a', 'b'] })
  const now = Date.parse('2026-12-25T00:00:00Z')
  assert.deepEqual(await sweep(db, { now }), { queued: 3, removed: 2, skipped: 1, removable: 2 })
  assert.deepEqual(db.calls.removed, ['a', 'b'])
  assert.deepEqual(db.calls.cleaned, ['a', 'b'])
  assert.deepEqual(db.calls.filters.map((f) => f[2]), [new Date(now - MIN_AGE_MS).toISOString(), new Date(now - MAX_AGE_MS).toISOString()])
})
test('sweep: dry run touches nothing; a storage error keeps the queue', async () => {
  const dry = fakeDb({ rows: ['a'], deletable: ['a'] })
  await sweep(dry, { dryRun: true }); assert.equal(dry.calls.removed, null)
  const bad = fakeDb({ rows: ['a'], deletable: ['a'], removeError: { message: 'x' } })
  await assert.rejects(sweep(bad)); assert.equal(bad.calls.cleaned, null)
})
