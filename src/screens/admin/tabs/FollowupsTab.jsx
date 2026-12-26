// Batch 34 - Follow-ups: listings that ended or are ending, labour, and offers without a photo. The admin messages the
// person on WhatsApp, or gives the item to a Kissan Mitra and sends the list to the Mitra, then renews or closes it.
// Mitras have no login: they answer the admin, and the admin closes. Nothing here deletes a listing.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Select, Spinner, TextInput } from '../../../components/ui'
import { listFollowups, saveFollowup, renewListing } from '../../../lib/admin/followupApi'
import { VIEWS, STATES, MITRA_BATCH, filterRows, countRows, openCount, farmerMessage, mitraMessage, waUrl } from '../../../lib/admin/followupRules'
import { getCategorySafe } from '../../../lib/listings/registry'
import { CATEGORY_META } from '../../../lib/listings/catalog'
import { fetchCrops, fetchEquipmentTypes } from '../../../lib/listings/listingsApi'
import { fill } from '../../../lib/mitra/mitraRules'
import { CatIcon } from '../../../components/CatIcon'
import Section, { PanelBox } from '../Section'
import { AdminError, Chip, btnGreen, btnPlain, istText } from '../common'

const PAGE = 20
const pill = (on) => `min-h-[48px] rounded-xl border-2 px-3 text-sm font-bold ${on ? 'border-green-700 bg-green-700 text-white' : 'border-stone-300 bg-white text-stone-800'}`
const wa = 'inline-flex min-h-[48px] items-center justify-center rounded-xl bg-green-600 px-4 text-base font-bold text-white'

function titleOf(r, lang, extras) {
  const cat = CATEGORY_META[r.category]?.[lang] || r.category
  const kind = r.listing_type === 'requirement' ? `${cat} ${lang === 'hi' ? 'चाहिए' : 'needed'}` : cat
  try {
    const first = getCategorySafe(r.category)?.summarize({ ...r, details: r.details || {} }, lang, extras).find((x) => !x.spec && !x.dates && x.value)
    return first ? `${kind}: ${first.value}` : kind
  } catch { return kind }
}

function Item({ r, mitras, t, lang, extras, busy, onSave, onRenew }) {
  const [note, setNote] = useState(r.note || '')
  const closed = r.status === 'closed'
  return (
    <li data-testid="followup-item" data-listing={r.listing_id} className="mb-3 rounded-2xl border-2 border-stone-200 bg-white p-3">
      <div className="flex items-start gap-2">
        <CatIcon category={r.category} className="text-2xl" />
        <div className="min-w-0 flex-1">
          <p className="break-words font-bold text-stone-900">{titleOf(r, lang, extras)}</p>
          <p className="break-words text-sm text-stone-700">{r.full_name || '—'}{r.place ? `, ${r.place}` : ''} · <a href={`tel:+91${r.phone}`} className="font-bold text-green-800 underline">{r.phone || '—'}</a></p>
          <p className="mt-1 flex flex-wrap gap-1">
            {r.kind === 'renew' && <Chip tone={r.is_expired ? 'red' : 'amber'}>{fill(t(r.is_expired ? 'fu_ended' : 'fu_ends'), { d: istText(r.expires_at, lang).split(',')[0] })}</Chip>}
            {r.contact_count > 0 && <Chip tone="blue">{fill(t('fu_contacted'), { n: r.contact_count, d: istText(r.contacted_at, lang) })}</Chip>}
            {r.sent_to_mitra_at && <Chip tone="green">{t('fu_sent_mitra')}</Chip>}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!closed && r.phone && (
          <a href={waUrl(r.phone, farmerMessage(r, titleOf(r, 'hi', extras)))} target="_blank" rel="noopener noreferrer" data-testid="fu-wa" onClick={() => onSave(r, { contacted: true })} className={wa}>{t('fu_wa')}</a>
        )}
        {!closed && r.kind === 'renew' && <button type="button" data-testid="fu-renew" disabled={busy} onClick={() => onRenew(r)} className={btnGreen}>{t('fu_renew')}</button>}
        <button type="button" data-testid="fu-close" disabled={busy} onClick={() => onSave(r, { status: closed ? 'open' : 'closed' })} className={btnPlain}>{t(closed ? 'fu_reopen' : 'fu_close')}</button>
      </div>
      {!closed && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Select aria-label={t('fu_mitra')} data-testid="fu-mitra" value={r.mitra_id || ''} disabled={busy} onChange={(e) => onSave(r, { mitra_id: e.target.value || null })}>
            <option value="">{t('fu_mitra_none')}</option>
            {mitras.map((m) => <option key={m.id} value={m.id}>{m.display_name}{m.area ? ` (${m.area})` : ''}</option>)}
          </Select>
          <TextInput aria-label={t('fu_note')} data-testid="fu-note" placeholder={t('fu_note')} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note.trim() !== (r.note || '')) onSave(r, { note }) }} />
        </div>
      )}
      {closed && r.note && <p className="mt-2 text-sm text-stone-700">{r.note}</p>}
    </li>
  )
}

export default function FollowupsTab({ actorId, t, lang }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState('renew')
  const [state, setState] = useState('todo')
  const [shown, setShown] = useState(PAGE)
  const [bulk, setBulk] = useState('')
  const [msg, setMsg] = useState(null)
  const [extras, setExtras] = useState({})

  const load = useCallback(async () => {
    try { setData(await listFollowups(actorId)); setError(null) } catch (e) { setError(e) }
  }, [actorId])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    let live = true
    Promise.all([fetchCrops(), fetchEquipmentTypes()]).then(([crops, equipmentTypes]) => { if (live) setExtras({ crops, equipmentTypes }) }).catch(() => {})
    return () => { live = false }
  }, [])
  useEffect(() => { setShown(PAGE); setMsg(null) }, [view, state])

  const rows = data?.rows || []
  const mitras = data?.mitras || []
  const list = useMemo(() => filterRows(data?.rows, view, state), [data, view, state])
  const counts = countRows(rows, view)

  // The saved fields come back from the database and replace the ones on screen.
  const apply = (r, f) => setData((d) => ({ ...d, rows: d.rows.map((x) => (x.listing_id === r.listing_id && x.kind === r.kind ? { ...x, status: f.status, mitra_id: f.mitra_id, note: f.note, contact_count: f.contact_count, contacted_at: f.contacted_at, sent_to_mitra_at: f.sent_to_mitra_at } : x)) }))
  const save = async (r, patch) => {
    setError(null)
    try { apply(r, await saveFollowup(actorId, r, patch)) } catch (e) { setError(e) }
  }
  const renew = async (r) => {
    if (!window.confirm(t('fu_renew_ask'))) return
    setBusy(true); setError(null)
    try { await renewListing(actorId, r.listing_id); setMsg(t('fu_renewed')); await load() } catch (e) { setError(e) } finally { setBusy(false) }
  }
  const assignAll = async () => {
    if (!bulk || !list.length) return
    setBusy(true); setError(null)
    const todo = list
    let done = 0
    try { for (const r of todo) { apply(r, await saveFollowup(actorId, r, { mitra_id: bulk })); done += 1 } } catch (e) { setError(e) } finally { setBusy(false); setMsg(fill(t('fu_assigned'), { n: done })); setBulk('') }
  }

  // Per Mitra: the open items of this view, in messages of at most MITRA_BATCH people; those not sent yet come first.
  const perMitra = mitras.map((m) => {
    const mine = filterRows(rows, view, 'mitra').filter((r) => r.mitra_id === m.id)
    const unsent = mine.filter((r) => !r.sent_to_mitra_at)
    return { m, mine, next: (unsent.length ? unsent : mine).slice(0, MITRA_BATCH), unsent: unsent.length }
  }).filter((x) => x.mine.length)

  return (
    <PanelBox k="followups">
      <Section title={t('adm_p_followups')} right={<button type="button" onClick={load} className={btnPlain}>{t('fu_refresh')}</button>}>
        <p className="mb-3 text-sm text-stone-700">{t('fu_help')}</p>
        <AdminError error={error} t={t} />
        {data === null ? (!error && <Spinner />) : (
          <>
            <div role="group" aria-label={t('adm_p_followups')} className="mb-2 grid grid-cols-3 gap-2">
              {VIEWS.map((v) => <button key={v} type="button" data-testid={`fu-view-${v}`} aria-pressed={view === v} onClick={() => { setView(v); setState('todo') }} className={pill(view === v)}>{t(`fu_view_${v}`)} ({openCount(rows, v)})</button>)}
            </div>
            <div role="group" aria-label={t('fu_state')} className="mb-3 grid grid-cols-3 gap-2">
              {STATES.map((s) => <button key={s} type="button" data-testid={`fu-state-${s}`} aria-pressed={state === s} onClick={() => setState(s)} className={pill(state === s)}>{t(`fu_state_${s}`)} ({counts[s]})</button>)}
            </div>
            {msg && <p role="status" data-testid="fu-msg" className="mb-3 rounded-xl bg-green-50 p-3 font-semibold text-green-900">{msg}</p>}

            {state === 'todo' && list.length > 1 && mitras.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-stone-50 p-2">
                <div className="min-w-[180px] flex-1">
                  <Select aria-label={t('fu_bulk')} data-testid="fu-bulk" value={bulk} disabled={busy} onChange={(e) => setBulk(e.target.value)}>
                    <option value="">{t('fu_bulk')}</option>
                    {mitras.map((m) => <option key={m.id} value={m.id}>{m.display_name}{m.area ? ` (${m.area})` : ''}</option>)}
                  </Select>
                </div>
                <button type="button" data-testid="fu-bulk-go" disabled={busy || !bulk} onClick={assignAll} className={btnGreen}>{fill(t('fu_bulk_go'), { n: list.length })}</button>
              </div>
            )}
            {state === 'mitra' && perMitra.map(({ m, mine, next, unsent }) => (
              <div key={m.id} data-testid="fu-mitra-send" className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 p-2">
                <span className="font-bold text-stone-900">{m.display_name}: {mine.length}{unsent ? <span className="font-semibold text-amber-800"> · {fill(t('fu_unsent'), { n: unsent })}</span> : null}{!m.phone && <span className="block text-sm font-normal text-stone-700">{t('fu_no_phone')}</span>}</span>
                <a href={waUrl(m.phone, mitraMessage(m, next.map((row) => ({ row, title: titleOf(row, 'hi', extras) }))))} target="_blank" rel="noopener noreferrer" onClick={() => next.forEach((r) => save(r, { sent_to_mitra: true }))} className={wa}>{fill(t('fu_send_mitra'), { n: next.length })}</a>
              </div>
            ))}

            {list.length === 0 ? <p data-testid="fu-empty" className="rounded-xl bg-stone-50 p-4 text-center text-stone-600">{t('fu_empty')}</p> : (
              <ul>{list.slice(0, shown).map((r) => <Item key={`${r.kind}-${r.listing_id}`} r={r} mitras={mitras} t={t} lang={lang} extras={extras} busy={busy} onSave={save} onRenew={renew} />)}</ul>
            )}
            {list.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE)} className={`${btnPlain} w-full`}>{t('fu_more')} ({list.length - shown})</button>}
          </>
        )}
      </Section>
    </PanelBox>
  )
}
