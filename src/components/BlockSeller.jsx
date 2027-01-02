import { useEffect, useState } from 'react'
import { useLang } from '../lib/i18n/LanguageProvider'
import { useNativeBack } from '../lib/useNativeBack'
import { blockSeller, unblockSeller } from '../lib/listings/blockedSellers'
import { useBlockedSellers } from '../lib/listings/useBlockedSellers'
import { CATEGORY_META } from '../lib/listings/catalog'

// App 0.1.5 - "इस विक्रेता को ब्लॉक करें", next to Report on a listing. Asks once, then every listing of that person is
// hidden on this phone. The listing page itself then shows <BlockedNotice> (ListingDetail).
export function BlockSellerButton({ listing }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  useNativeBack(open, () => setOpen(false))
  if (!listing?.user_id) return null
  const label = t(listing.listing_type === 'requirement' ? 'block_person' : 'block_seller')
  return (
    <>
      <button type="button" data-testid="block-seller" onClick={() => setOpen(true)} className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-stone-500 hover:text-red-600">
        🚫 {label}
      </button>
      {open && (
        <div className="ks-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={label} className="w-full max-w-md rounded-t-2xl bg-white p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-stone-900">{label}?</h2>
            <p className="mt-1 text-base text-stone-700">{t('block_intro')}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button" data-testid="block-confirm"
                onClick={() => { setOpen(false); blockSeller({ id: listing.user_id, category: listing.category, place: listing.village_name || listing.village_town || null }) }}
                className="min-h-[48px] flex-1 rounded-lg bg-red-700 px-4 font-bold text-white"
              >
                {t('block_yes')}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="min-h-[48px] rounded-lg border border-stone-300 px-4 font-semibold text-stone-700">{t('report_cancel')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// What a blocked person's listing page shows instead of the listing.
export function BlockedNotice({ userId, onBrowse }) {
  const { t } = useLang()
  useEffect(() => { window.scrollTo(0, 0) }, []) // the button that was pressed is at the end of a long page
  return (
    <div data-testid="blocked-notice" className="my-8 rounded-2xl border-2 border-stone-200 bg-white p-5 text-center">
      <p className="text-lg font-bold text-stone-900">🚫 {t('block_done_title')}</p>
      <p className="mt-1 text-base text-stone-700">{t('block_done_text')}</p>
      <button type="button" onClick={onBrowse} className="mt-4 min-h-[48px] w-full rounded-xl bg-green-700 px-4 text-lg font-bold text-white">{t('block_see_others')}</button>
      <button type="button" data-testid="unblock-here" onClick={() => unblockSeller(userId)} className="mt-2 min-h-[48px] w-full rounded-xl border-2 border-stone-300 px-4 font-bold text-stone-700">{t('block_undo')}</button>
    </div>
  )
}

// The list with "Unblock" buttons: on the Profile page and at the end of Browse (people who are not logged in can block too).
export function BlockedSellersList({ className = '' }) {
  const { t, lang } = useLang()
  const list = useBlockedSellers()
  if (!list.length) return null
  return (
    <section data-testid="blocked-list" className={`rounded-2xl border-2 border-stone-200 bg-white p-4 ${className}`}>
      <h2 className="text-lg font-bold text-stone-800">🚫 {t('block_list_title')} ({list.length})</h2>
      <p className="mt-1 text-sm text-stone-600">{t('block_list_note')}</p>
      <ul className="mt-2 divide-y divide-stone-100">
        {list.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words text-base text-stone-800">
              {[CATEGORY_META[x.category]?.[lang], x.place].filter(Boolean).join(' · ') || t('block_list_unknown')}
              {x.at ? <span className="block text-sm text-stone-500">{new Date(x.at).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN')}</span> : null}
            </span>
            <button type="button" data-testid="unblock" onClick={() => unblockSeller(x.id)} className="min-h-[44px] shrink-0 rounded-lg border-2 border-green-700 px-3 text-sm font-bold text-green-800">{t('block_undo')}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
