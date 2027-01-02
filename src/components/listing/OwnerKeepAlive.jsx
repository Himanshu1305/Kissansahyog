// Batch 34 - on "My listings": keep a listing for 30 more days when it ended or ends within 5 days, and add photos to an
// offer that has none. Both need the owner's live session (migration 0083).
import { useRef, useState } from 'react'
import { useLang } from '../../lib/i18n/LanguageProvider'
import { Spinner } from '../ui'
import { renewMyListing, addMyListingPhotos, listingErrorKey } from '../../lib/listings/listingsApi'
import { uploadPhotos } from '../../lib/listings/photos'
import { PHOTO_LIMITS } from '../../lib/listings/catalog'
import { datesOver } from '../../lib/listings/listingDates'

const DAY = 86_400_000
export function canRenew(l, now = Date.now()) {
  return l.status === 'active' && !l.admin_disabled && Date.parse(l.expires_at) < now + 5 * DAY
}
export function wantsPhoto(l) {
  return l.status === 'active' && !l.admin_disabled && l.listing_type === 'offer' && l.category !== 'labor' && !(l.details?.photo_urls || []).length
}
const big = 'mt-2 flex min-h-[52px] w-full items-center justify-center rounded-xl px-4 text-lg font-bold disabled:opacity-60'

export default function OwnerKeepAlive({ listing, actorId, onDone, onError }) {
  const { t } = useLang()
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const renew = canRenew(listing)
  const photo = wantsPhoto(listing)
  const over = listing.status === 'active' && !listing.admin_disabled && datesOver(listing)
  if (!renew && !photo && !over) return null
  const run = async (fn, ok) => {
    setBusy(true)
    try { await fn(); await onDone(t(ok)) } catch (e) { onError(t(e.i18nKey || (e.code === 'not_authenticated' ? 'err_not_authenticated' : listingErrorKey(e)))) } finally { setBusy(false) }
  }
  const pick = (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    const limit = PHOTO_LIMITS[listing.category] || PHOTO_LIMITS.default
    run(async () => {
      const urls = await uploadPhotos(files, actorId, limit)
      await addMyListingPhotos({ actorId, listingId: listing.id, urls })
    }, 'mine_photo_done')
  }
  if (busy) return <Spinner />
  return (
    <div>
      {over && <p data-testid="dates-over" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-base font-semibold text-amber-900">{t('mine_dates_over')}</p>}
      {renew && <button type="button" data-testid="renew-listing" onClick={() => run(() => renewMyListing({ actorId, listingId: listing.id }), 'mine_renew_done')} className={`${big} bg-green-700 text-white`}>{t('mine_renew')}</button>}
      {photo && <button type="button" data-testid="add-photo" onClick={() => input.current?.click()} className={`${big} border-2 border-green-700 bg-white text-green-800`}>{t('mine_photo')}</button>}
      <input ref={input} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-label={t('mine_photo')} onChange={pick} />
    </div>
  )
}
