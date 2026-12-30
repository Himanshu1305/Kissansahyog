// Batch 31NY - the special-day line of 31 Dec and 1 Jan, and the new year first tasks lead of 1 Jan.
import test from 'node:test'
import assert from 'node:assert/strict'
import { simulateDay, weatherCases } from '../../scripts/morning/simulate.mjs'
import { loadData } from '../../scripts/morning/lib/generate.js'
import { specialDayFor } from '../../scripts/morning/lib/specialDay.js'
import { pickLead } from '../../scripts/morning/lib/lead.js'
import { dateLine, lintWords, HARD_CHARS } from '../../scripts/morning/lib/compose.js'
import { buildVoiceScript, VOICE_NEW_TARGET } from '../../scripts/morning/voice/voiceScript.mjs'
import { S, fmt } from '../../scripts/morning/strings.hi.js'

const DATA = loadData()
const CASES = await weatherCases()
const EVE = '2026-12-31', NEW = '2027-01-01'
const day = (date, { data = DATA, weather = CASES[0], ...o } = {}) => simulateDay(date, weather, { data, ...o })
const special = (date) => DATA.specialDays.find((d) => d.date === date)

test('31NY (a): greeting, date line, special-day line on both days', async () => {
  for (const date of [EVE, NEW]) {
    const lines = (await day(date)).message.split('\n')
    assert.equal(lines[0], S.greeting)
    assert.ok(lines[1].startsWith(dateLine(date, null)), lines[1])
    assert.equal(lines[2], special(date).greet_hi)
  }
})

test('31NY (b): 31 Dec is still led by the PMFBY deadline, and its teaser names what 1 Jan leads with', async () => {
  const r = await day(EVE)
  assert.equal(r.model.lead.type, 'deadline')
  assert.equal(r.model.lead.items[0].id, 'pmfby-rabi')
  assert.ok(r.message.includes(fmt(S.teaser, { text: special(NEW).lead.title_hi })))
})

test('31NY (c): 1 Jan leads with the new year first tasks, word for word from verified records', async () => {
  for (const weather of CASES) {
    const r = await day(NEW, { weather })
    const { lead } = r.model
    assert.equal(lead.type, 'newyear')
    assert.equal(lead.linkKey, 'scheme')
    assert.ok(lead.items.length >= 2 && lead.items.length <= 3)
    assert.ok(r.message.includes(`${S.leadTitle}\n${special(NEW).lead.title_hi}\n`))
    for (const { id } of lead.items) {
      assert.ok(!['soil-card', 'kcc'].includes(id), id)
      const s = DATA.schemes.find((x) => x.id === id)
      assert.equal(s.verified, true)
      assert.ok(r.message.includes([fmt(S.schemeNews, { title: s.title_hi, news: s.news_hi }), fmt(S.schemeWho, { who: s.who_hi }), s.action_hi, fmt(S.slotSchemeSource, { source: s.source_name })].join('\n')), id)
    }
    assert.deepEqual(r.violations, [])
  }
})

test('31NY (c): a manual lead, an official warning and a scheme deadline still win; one record is not enough', () => {
  const base = { date: NEW, schemes: DATA.schemes, manualLeads: [], specialDay: special(NEW) }
  assert.equal(pickLead(base).type, 'newyear')
  const manual = { date: NEW, text_hi: 'एक ज़रूरी सूचना', link: '/yojana', source_name: 'test', reviewed: true }
  assert.equal(pickLead({ ...base, manualLeads: [manual] }).type, 'manual')
  assert.equal(pickLead({ ...base, officialWarning: { text_hi: 'चेतावनी', source_name: 'test' } }).type, 'warning')
  const due = { id: 'x', title_hi: 'परीक्षा योजना', deadline: NEW, verified: true, source_name: 'test' }
  assert.equal(pickLead({ ...base, schemes: [...DATA.schemes, due] }).type, 'deadline')
  const one = pickLead({ ...base, schemes: DATA.schemes.filter((s) => s.id !== 'kcc-collateral' && s.id !== 'solar-pump') })
  assert.equal(one.type, 'theme')
  assert.ok(one.reasonLog.some((l) => l.startsWith('new year lead: only 1')))
})

test('31NY (d): a day without a special-day record is exactly the same with and without the file', async () => {
  const without = { ...DATA, specialDays: [] }
  for (const date of ['2026-12-29', '2027-01-02', '2027-01-15']) {
    const a = await day(date), b = await day(date, { data: without })
    assert.equal(a.message, b.message, date)
    assert.equal(buildVoiceScript(a.model).text, buildVoiceScript(b.model).text, date)
  }
})

test('31NY (e): no special-day line holds a price word or a banned word', () => {
  for (const d of DATA.specialDays) {
    const text = [d.greet_hi, d.voice_hi, d.lead?.title_hi || ''].join('\n')
    assert.deepEqual(lintWords(text), [], d.id)
    assert.doesNotMatch(text, /भाव|दाम|रेट|₹|कीमत/, d.id)
    assert.ok(d.greet_hi.length < 80, d.id)
  }
})

test('31NY (f): a record that is not reviewed prints only with --draft', async () => {
  const data = { ...DATA, specialDays: DATA.specialDays.map((d) => ({ ...d, reviewed: false })) }
  for (const date of [EVE, NEW]) {
    assert.equal(specialDayFor(date, data.specialDays), null)
    const r = await day(date, { data })
    assert.ok(!r.message.includes(special(date).greet_hi))
    assert.notEqual(r.model.lead.type, 'newyear')
    assert.ok((await day(date, { data, draft: true })).message.includes(special(date).greet_hi))
  }
})

test('31NY (g): post within the hard limit, voice within 750 characters and it says the greeting', async () => {
  for (const date of [EVE, NEW]) {
    for (const weather of CASES) {
      const r = await day(date, { weather })
      const v = buildVoiceScript(r.model)
      assert.ok(r.message.length <= HARD_CHARS, `${date} ${weather.name} ${r.message.length}`)
      assert.ok(v.chars <= VOICE_NEW_TARGET[1], `${date} ${weather.name} voice ${v.chars}`)
      assert.ok(v.text.includes(special(date).voice_hi), v.text)
      if (date === NEW) assert.ok(v.text.indexOf(special(NEW).lead.title_hi) > 0 && !v.text.includes('के आई'), v.text)
    }
  }
})
