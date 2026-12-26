import test from 'node:test'
import assert from 'node:assert/strict'
import { filterRows, countRows, openCount, farmerMessage, mitraMessage, waUrl, waNumber } from '../../src/lib/admin/followupRules.js'
const r = (o) => ({ kind: 'renew', category: 'equipment', status: 'open', mitra_id: null, listing_id: 'x', full_name: 'राम', place: 'देवरी', phone: '9000000001', is_expired: true, expires_at: '2026-12-20T05:00:00Z', ...o })
const rows = [r({}), r({ category: 'labor' }), r({ mitra_id: 'm' }), r({ status: 'closed', mitra_id: 'm' }), r({ kind: 'photo' })]
test('each item is in exactly one view and one state', () => {
  assert.deepEqual(countRows(rows, 'renew'), { todo: 1, mitra: 1, closed: 1 })
  assert.equal(filterRows(rows, 'labour', 'todo').length, 1)
  assert.equal(openCount(rows, 'photo'), 1)
  assert.equal(openCount(rows, 'renew'), 2)
})
test('farmer messages: name, listing, date, link; the photo one asks for a photo', () => {
  const m = farmerMessage(rows[0], 'मशीन: ट्रैक्टर')
  for (const w of ['राम', 'ट्रैक्टर', '20 दिसंबर', 'बंद हो गई', 'https://kissansahyog.com/my']) assert.ok(m.includes(w), w)
  assert.ok(farmerMessage(r({ is_expired: false }), 'x').includes('बंद हो जाएगी'))
  assert.ok(farmerMessage(rows[4], 'x').includes('फ़ोटो जोड़ें'))
})
test('the Mitra message lists people and asks to keep the numbers private', () => {
  const m = mitraMessage({ display_name: 'गोविंद' }, [{ row: rows[0], title: 'अ' }, { row: r({ phone: null }), title: 'ब' }])
  for (const w of ['गोविंद', '1. राम, देवरी', '9000000001', '2.', 'नंबर नहीं', 'किसी और को न दें']) assert.ok(m.includes(w), w)
})
test('WhatsApp links', () => {
  assert.equal(waNumber('+91 90000 00001'), '919000000001')
  assert.equal(waNumber('123'), '')
  assert.ok(waUrl(null, 'क').startsWith('https://wa.me/?text='))
})
