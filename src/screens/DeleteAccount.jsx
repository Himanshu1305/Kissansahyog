// /delete-account (Batch 33) - public page: how to delete an account, with and without logging in. Copy: src/content/deleteAccount.js.
import { Link } from 'react-router-dom'
import { useLang } from '../lib/i18n/LanguageProvider'
import { PageShell } from '../components/layout'
import { deleteAccount as c } from '../content/deleteAccount'

const box = 'mt-5 rounded-2xl border-2 border-stone-100 bg-white p-4'
const h2 = 'text-xl font-bold text-stone-900'
const body = 'mt-2 text-[17px] leading-relaxed text-stone-800'
const button = 'mt-4 inline-block min-h-[48px] rounded-xl px-5 py-3 text-base font-bold'

export default function DeleteAccount() {
  const { t, lang } = useLang()
  const p = (v) => v[lang] ?? v.hi
  return (
    <PageShell width="content" crumbs={[{ label: t('del_nav') }]}>
      <h1 className="text-2xl font-bold text-stone-900">{p(c.title)}</h1>
      <p className={body}>{p(c.lead)}</p>

      <section className={box} data-testid="delete-self">
        <h2 className={h2}>{p(c.self.title)}</h2>
        <ol className={`${body} list-decimal space-y-1 pl-6`}>{c.self.steps.map((s, i) => <li key={i}>{p(s)}</li>)}</ol>
        <Link to="/login?next=%2Fprofile" className={`${button} bg-green-800 text-white`}>{p(c.self.button)}</Link>
      </section>

      <section className={box} data-testid="delete-mail">
        <h2 className={h2}>{p(c.mail.title)}</h2>
        <p className={body}>{p(c.mail.text)}</p>
        <a href={`mailto:hello@kissansahyog.com?subject=${encodeURIComponent(c.mail.subject)}`} className={`${button} border-2 border-green-800 text-green-800`}>{p(c.mail.button)}</a>
      </section>

      <section className={box}>
        <h2 className={h2}>{p(c.removed.title)}</h2>
        <ul className={`${body} list-disc space-y-1 pl-6`}>{c.removed.items.map((s, i) => <li key={i}>{p(s)}</li>)}</ul>
      </section>
      <section className={box}>
        <h2 className={h2}>{p(c.kept.title)}</h2>
        <p className={body}>{p(c.kept.text)}</p>
      </section>
      <section className={box}>
        <h2 className={h2}>{p(c.some.title)}</h2>
        <p className={body}>{p(c.some.text)}</p>
      </section>
      <p className={`${body} mt-5`}><Link to="/privacy" className="font-semibold text-green-800 underline">{t('privacy_title')}</Link></p>
    </PageShell>
  )
}
