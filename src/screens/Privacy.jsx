import { Link, useNavigate } from 'react-router-dom'
import { useLang } from '../lib/i18n/LanguageProvider'
import { PageShell } from '../components/layout'
import { privacyPolicy, PRIVACY_UPDATED } from '../lib/i18n/legal'

// Bilingual Privacy Policy (Hindi first), text in src/lib/i18n/legal.js. Batch 33 removed the "initial draft"
// banner; a lawyer has not reviewed the text yet (docs/store/APP_BACKLOG.md).
export default function Privacy() {
  const { t } = useLang()
  const navigate = useNavigate()
  return (
    <PageShell width="content">
      <button type="button" onClick={() => navigate('/')} className="mb-4 text-sm font-semibold text-green-800 underline">
        ‹ {t('back_to_home')}
      </button>
      <h1 className="text-2xl font-bold text-stone-900">{t('privacy_title')}</h1>
      <p className="mt-2 text-sm text-stone-600" data-testid="privacy-updated">{PRIVACY_UPDATED.hi} · {PRIVACY_UPDATED.en}</p>
      <div className="mt-6 space-y-6">
        {privacyPolicy.map((p, i) => (
          <div key={i} className="rounded-2xl border-2 border-stone-100 bg-white p-4">
            <h2 className="mb-2 text-lg font-bold text-green-900">{p.title.hi} <span className="block text-base font-semibold text-stone-600">{p.title.en}</span></h2>
            <p className="leading-relaxed text-stone-900">{p.hi}</p>
            <p className="mt-1 leading-relaxed text-stone-600">{p.en}</p>
          </div>
        ))}
      </div>
      <p className="mt-6"><Link to="/delete-account" className="font-semibold text-green-800 underline">{t('del_nav')}</Link></p>
    </PageShell>
  )
}
