// The whole generation as one function: inputs in, { message, poll, report, model } out. No file or network access here
// except through the injected loaders, so the tests can run it fully offline.
import { readFileSync } from 'node:fs'
import { S, fmt } from '../strings.hi.js'
import { istDate, addDays } from './ist.js'
import { tithiAt, SAGAR } from './tithi.js'
import { loadWeather, loadDistrictsWeather, PROVIDER_NAME } from './weather.js'
import { DISTRICTS } from './districts.js'
import { buildDistrictSummaries, districtReportLines, districtsOff } from './districtWeather.js'
import * as RV from '../../../src/lib/weather/rainVerdict.js'
import { pickTasks, pickDayTasks, sowingOpen } from './workRules.js'
import { chooseDate, summarize, MAX_MOVE_PCT, MIN_MANDIS, WINDOW_DAYS, MEDIAN_BAND } from './mandi.js'
import { compose, lint, lintWords, pickBlessing, TARGET_CHARS, HARD_CHARS, KVK_PHONE } from './compose.js'
import { pickSlot, pickMela, festivalToday, contentOff } from './content.js'
import { pickPoll, pollText, yesterdayLine } from './poll.js'
import { applyKvk, loadKvkAnswers } from './kvk.js'
import { auditData, auditWarnings } from './freshness.js'
import { divisionWeather } from './division.js'
import { BANNERS } from '../../../src/content/kamPani.js'
import { buildAdvice, THRESHOLDS as ADVICE } from './advice.js'
import { pickCropStage } from './cropStage.js'
import { themeFor, repeats, NO_REPEAT_DAYS } from './themes.js'
import { pickLead, trimNewYear, MOVE, DEADLINE } from './lead.js'
import { specialDayFor } from './specialDay.js'
import { loadListings } from './nearby.js'
import { pickSecond } from './secondBlock.js'
import { keysOf, printedBlocks } from './printed.js'
import { loadSawaal } from './supa.js'
import { runway } from './freshness.js'
import { boxSummary, fourthCrop, BOX } from './mandi.js'
import { getSkyDays } from './weather.js'
import { weekday, daysBetween } from './ist.js'

const DATA_DIR = new URL('../../../data/morning/', import.meta.url)

// Batch 31: an approved expert record shows for a week from its approval date (or until its own show_until).
export function expertFor(list, date) {
  return (list || []).filter((e) => e.text_hi && e.institution && e.date_approved && e.date_approved <= date && date <= (e.show_until || addDays(e.date_approved, 6)))
    .map((e, i) => ({ id: e.id || `expert-${i + 1}`, text_hi: e.text_hi, who: e.approved_by_expert === true ? [e.name, e.designation, e.institution].filter(Boolean).join(', ') : e.institution }))
}

// Batch 31: the crop-stage item due today, with the admin's KVK answers laid over it; else, every third day, a KVK late-sowing line.
export function cropLineFor(data, date, { draft = false, wet = false } = {}) {
  const stages = Object.fromEntries(((data.cropCalendar && data.cropCalendar.stages) || []).filter((s) => s.kvk).map((s) => [s.id, s]))
  const items = (data.cropStage || []).map((it) => { const k = stages[it.kvk_stage]; return k ? { ...it, das_from: k.das_from, das_to: k.das_to, source_name: k.source_name, reviewed: true } : it })
  const due = pickCropStage(items, date, { draft, wet })
  if (due) return due
  const late = ((data.cropCalendar && data.cropCalendar.static) || []).find((e) => e.kvk && e.from <= date && date <= e.to)
  return late && daysBetween(late.from, date) % 3 === 0 ? late : null
}
export function loadData(dir = DATA_DIR) {
  const j = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
  const opt = (f) => { try { return j(f) } catch (e) { if (e.code === 'ENOENT') return []; throw e } }
  return {
    workRules: j('work-rules.json'), msp: j('msp-reference.json').entries, procurement: j('procurement-windows.json'), schemes: j('scheme-calendar.json'),
    festivals: j('festivals.json'), tips: j('tips.json'), gyaan: j('gyaan.json'), lines: j('lines.json'), polls: j('polls.json'), pollResults: j('poll-results.json'),
    events: j('events.json'), cropCalendar: j('crop-calendar.json'), moneyFacts: j('money-facts.json'), // Batch 21
    // Batch 31: a data folder without these files (older test folders) simply has nothing for them
    weatherAdvice: opt('weather-advice.json'), cropStage: opt('crop-stage.json'), kahawat: opt('kahawat.json'), pests: opt('pest-signs.json'), gyaanFarm: opt('gyaan-farm.json'), savingTips: opt('saving-tips.json'),
    manualLeads: opt('manual-lead.json'), expert: opt('expert-advice.json'), places: opt('places.json'),
    specialDays: opt('special-days.json'), // Batch 31NY
  }
}

// opts: { date, draft, data, nowIso, loaders: { weather(date) -> forecast|null, mandi(date) -> {rows, flag}|null (throws on failure), yesterdayPoll(date) -> {question_id,pct}|null } }
export const DISTRICT_STEP_LIMIT_MS = 25000 // hard time limit of the whole district step (Batch 18)
export async function generate({ date, draft = false, data, loaders, nowIso = null, env = process.env, districtLimitMs = DISTRICT_STEP_LIMIT_MS }) {
  const yesterday = addDays(date, -1)
  const notes = []   // per-section report lines
  const unreviewed = []

  // Batch 29: answers an admin entered in the "KVK questions" tab (read only, public key). They are laid over the repo data for this run only;
  // any problem (database down, bad row) leaves the data as it was and adds one line to the report.
  const kvkNotes = []
  if (!contentOff(env) && loaders.kvk) {
    try { const r = applyKvk(data, await loaders.kvk(date), date); data = r.data; for (const n of r.notes) kvkNotes.push(n) } catch (e) { kvkNotes.push(`WARNING kvk: the saved KVK answers could not be read (${String(e && e.message).slice(0, 80)}); the post uses the repo data`) }
  }

  // weather
  let weather = null
  try { weather = await loaders.weather(date) } catch { weather = null }
  notes.push(weather ? `weather: OK (${weather.provider}), days ${weather.days.map((d) => d.date).join(', ')}` : 'weather: OMITTED (forecast failed or timed out); weather-dependent tasks and the weather lines are left out')
  notes.push(`weather source: ${weather ? (weather.sourceNote || weather.source || 'fixture') : 'none (weather omitted)'}`)
  // Batch 17B: ONE rain verdict for the card, the message, the voice and the tasks (the same module /mausam uses).
  const now = nowIso || new Date().toISOString()
  const verdict = weather ? RV.rainVerdict({ hourly: weather.hourly, daily: weather.daily || RV.toDailyShape(weather.days), nowIso: now, source: weather.source || 'cache' }) : null
  if (verdict) notes.push(`rain verdict: ${verdict.level} for the rest of today (${verdict.mmRestOfToday} mm), ${verdict.mm48h} mm in 48 h, ${verdict.mm72h} mm in 72 h; spraying ${verdict.spray.status}, harvest ${verdict.harvest.status}${verdict.hasHourly ? '' : ' (day totals only, no hourly series)'}`)

  // Batch 18: the weather of all six districts. Everything here is guarded: ANY exception or a timeout leaves the new parts out and the post exactly as before.
  let districts = null
  const districtNotes = []
  if (districtsOff(env)) districtNotes.push('districts: OFF (MORNING_DISTRICTS=off) - no district section, strip or voice sentence')
  else if (!loaders.districts) districtNotes.push('districts: not requested (no district loader)')
  else {
    let timer = null
    try {
      const work = (async () => {
        const raw = await loaders.districts(date)
        const items = buildDistrictSummaries(raw, { nowIso: now, sagar: weather && verdict ? { weather, verdict } : null })
        return { raw, items }
      })()
      const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`district step took longer than ${Math.round(districtLimitMs / 1000)} s`)), districtLimitMs) })
      const got = await Promise.race([work, limit])
      districts = got.items
      districtNotes.push(`districts: ${districts.filter((d) => d.available).length} of ${districts.length} available`, ...districtReportLines(districts, got.raw, Date.parse(now)))
    } catch (e) {
      districts = null
      districtNotes.push(`districts: LEFT OUT - ${String(e && e.message).slice(0, 120)}; the post is made without the district parts`)
    } finally { if (timer) clearTimeout(timer) }
  }
  notes.push(...districtNotes)

  const off = contentOff(env)
  // mandi
  let mandi = null, mandiNote = '', suspect = [], skipped = [], flag = null
  try {
    const got = await loaders.mandi(date)
    flag = got.flag
    if (off) {
      const pick = chooseDate(got.rows, yesterday)
      if (!pick) mandiNote = `OMITTED: no Sagar-division price rows in the last 3 days up to ${yesterday} (rows read: ${got.rows.length}, filter ${flag})`
      else {
        const sum = summarize(got.rows, pick.date)
        suspect = sum.suspect; skipped = sum.skipped
        if (!sum.shown.length) mandiNote = `OMITTED: data date ${pick.date} had no crop with prices from ${MIN_MANDIS}+ mandis that passed the checks`
        else { mandi = { ...sum, date: pick.date, isYesterday: pick.isYesterday, fourth: null }; mandiNote = `OK: data date ${pick.date}${pick.isYesterday ? ' (yesterday)' : ' (OLDER than yesterday, labelled in the message)'}, filter ${flag}, ${sum.shown.length} crop(s) shown` }
      }
    } else {
      // Batch 31F: every crop takes its own newest day with enough mandis
      const sum = boxSummary(got.rows, yesterday)
      suspect = sum.suspect; skipped = sum.skipped
      if (!sum.shown.length) mandiNote = `OMITTED: no crop had enough mandis on any of the last ${BOX.lookbackDays} days up to ${yesterday} (rows read: ${got.rows.length}, filter ${flag})`
      else {
        mandi = { ...sum, isYesterday: sum.date === yesterday, fourth: fourthCrop(got.rows, date) }
        mandiNote = `OK: newest data date ${sum.date}${mandi.isYesterday ? ' (yesterday)' : ' (OLDER than yesterday, labelled in the message)'}, filter ${flag}, ${sum.shown.length} crop(s) shown; per crop: ${[...sum.shown, ...sum.extra].map((c) => `${c.crop.en} ${c.date} (${c.nMandis})`).join(', ')}`
      }
    }
  } catch (e) { mandiNote = `OMITTED: could not read mandi data (${e.message})` }
  notes.push(`mandi: ${mandiNote}`)

  // tasks
  const day0 = weather ? weather.days[0] : null
  const open = sowingOpen(date, BANNERS.sowing.validUntil)
  let tasks, fired, taskSource = null, taskCalendar = null
  if (off) {
    // MORNING_CONTENT=off: the old single sowing rule, exactly as before Batch 21
    ;({ tasks, fired } = pickTasks(data.workRules, day0, { sowingOpen: open, verdict }))
    notes.push('content: OFF (MORNING_CONTENT=off) - old weekday slot map, old headings, old single sowing rule')
  } else {
    // Batch 31: the new post has no work-rule list; its advice comes from the weather block and the crop-stage line
    tasks = []; fired = []
  }
  // Batch 27: stale deadlines in the data are held back by the pickers; the audit says which ones, and which files are running dry
  let warnings = []
  try { warnings = off ? [] : auditWarnings(auditData(data, date)) } catch (e) { warnings = [`WARNING freshness: the data audit itself failed (${String(e && e.message).slice(0, 100)}); the post was made without it`] }
  for (const w of warnings) notes.push(w)
  for (const n of kvkNotes) { notes.push(n); if (n.startsWith('WARNING')) warnings.push(n) } // Batch 29
  if (off) notes.push(`aaj ka kaam: ${tasks.length ? `rules fired: ${fired.join(', ')}` : 'OMITTED: no rule fired'}`)

  // tithi / festival / blessing / poll
  const tithi = tithiAt(date)
  let festival = (data.festivals || []).find((f) => f.verified === true && f.date === date) || null
  let festivalFrom = 'festivals.json'
  if (!festival && !off) { // Batch 24: the approved festivals of events.json (reviewed, near) also give today's greeting
    const fe = festivalToday(date, data, draft)
    if (fe) { festival = fe.festival; festivalFrom = 'events.json'; if (fe.unreviewed) unreviewed.push(`festival:${festival.id}`) }
  }
  const blessing = off ? pickBlessing(data.lines.blessing, date, draft) : null
  if (blessing && blessing.reviewed !== true) unreviewed.push(`blessing:${blessing.id}`)

  // Batch 31: an official weather warning, only when one is actually supplied (there is no feed yet, so this stays silent)
  let officialWarning = null
  try { officialWarning = loaders.warnings ? await loaders.warnings(date) : null } catch { officialWarning = null }
  if (officialWarning && !officialWarning.text_hi) officialWarning = null
  notes.push(`official warning: ${officialWarning ? `supplied (${officialWarning.source_name || 'no source named'})` : 'none supplied'}`)

  const model = { legacy: off, officialWarning, date, tithi, festival, blessing, weather, verdict, tasks, mandi, mspEntries: data.msp, procurement: data.procurement, districts }
  const shownItems = [] // Batch 31 (B8): id and source of every data item in the post
  let poll = null, pollYesterday = null, extraReport = []

  const loadPoll = async () => {
    let yRes = null
    try { yRes = loaders.yesterdayPoll ? await loaders.yesterdayPoll(date) : data.pollResults[yesterday] || null } catch { yRes = null }
    return yesterdayLine(yRes, data.polls)
  }

  if (off) {
    poll = pickPoll(data.polls, date, { weekdays: false })
    pollYesterday = await loadPoll()
    const slot = pickSlot(date, { draft, data, summary: mandi, sowingValidUntil: BANNERS.sowing.validUntil, env })
    model.slot = slot
    if (slot) for (const id of slot.usedUnreviewed) unreviewed.push(`${slot.kind}:${id}`)
    notes.push(`rotating slot: ${slot ? slot.kind : 'none today'}`)
    model.mela = null
    notes.push('mela: OFF (MORNING_CONTENT=off)')
  } else {
    const safe = async (name, fn, fallback) => { try { return fn ? await fn(date) : fallback } catch (e) { notes.push(`${name}: not available (${String(e && e.message).slice(0, 80)})`); return fallback } }
    model.skyDays = await safe('humidity and cloud', loaders.sky, [])
    const sawaal = await safe('farmer questions', loaders.sawaal, [])
    const listings = await safe('listings', loaders.listings, [])
    notes.push(`humidity and cloud: ${model.skyDays.length ? `${model.skyDays.length} days (Sagar centre point)` : 'none (the rust and aphid rules cannot fire)'}; farmer questions read: ${sawaal.length}; live listings read: ${listings.length}`)

    model.advice = buildAdvice(model, data.weatherAdvice, { draft })
    for (const r of model.advice.used) { shownItems.push({ id: `weather-advice:${r.id}`, source: r.source_name }); if (r.reviewed !== true) unreviewed.push(`weather:${r.id}`) }

    model.expert = expertFor(data.expert, date)
    for (const e of model.expert) shownItems.push({ id: `expert:${e.id}`, source: e.who })

    model.specialDay = specialDayFor(date, data.specialDays, { draft })
    if (model.specialDay) {
      shownItems.push({ id: model.specialDay.id, source: model.specialDay.source_name })
      if (model.specialDay.reviewed !== true) unreviewed.push(`special-day:${model.specialDay.id}`)
    }
    model.schemes = data.schemes
    model.manualLeads = data.manualLeads
    model.lead = pickLead(model, { lintText: (t) => lintWords(t) })
    const t = themeFor(date, { data, sawaal, mandi, draft, reminded: new Set(model.lead.reminders.map((r) => r.id)) })
    model.theme = t.theme
    // Batch 31D: what the block under the weather already prints today (the theme, or the lead that replaced it): ids and topics
    const headIds = ((model.lead.type === 'theme' ? t.theme?.shown : model.lead.items) || []).map((i) => i.id)
    const head = keysOf(headIds, data)
    const inHead = (id) => [...keysOf([id], data)].some((k) => head.has(k))
    // no reminder when that block already tells the same scheme
    model.reminders = model.lead.reminders.filter((r) => !inHead(r.id))
    // tomorrow's teaser: a manual lead is not announced; a deadline day is announced as one, not as the theme it will replace
    const tomorrow = addDays(date, 1)
    const ahead = pickLead({ date: tomorrow, schemes: data.schemes, manualLeads: data.manualLeads, specialDay: specialDayFor(tomorrow, data.specialDays, { draft }) }, { lintText: (x) => lintWords(x) })
    model.teaser = ahead.type === 'manual' ? null : ahead.type === 'deadline' ? fmt(S.teaserDeadline, { title: ahead.title }) : ahead.type === 'newyear' ? ahead.title : t.next ? S.teasers[t.next.kind] || null : null
    if (model.lead.type === 'theme') {
      if (t.theme) { shownItems.push(...t.theme.shown); for (const id of t.theme.unreviewed) unreviewed.push(`${t.theme.kind}:${id}`) }
    } else shownItems.push(...(model.lead.items || []))
    shownItems.push(...model.reminders.map((r) => ({ id: `reminder:${r.id}`, source: r.source })))

    model.mela = pickMela(date, { draft, data, env, countdownShown: model.lead.type === 'theme' && model.theme?.kind === 'mela' })
    if (model.mela) { // the Sunday recap may already list a fair that is 7 days or 1 day away
      const { ids, lines, usedUnreviewed } = model.mela
      const keep = ids.map((id, i) => ({ id, line: lines[i] })).filter((x) => !inHead(x.id))
      model.mela = keep.length ? { ids: keep.map((x) => x.id), lines: keep.map((x) => x.line), usedUnreviewed: usedUnreviewed.filter((id) => keep.some((x) => x.id === id)) } : null
    }
    if (model.mela) { for (const id of model.mela.usedUnreviewed) unreviewed.push(`mela:${id}`); shownItems.push(...model.mela.ids.map((id) => ({ id, source: 'events.json' }))) }

    const rain48 = verdict?.windows?.h48?.level
    const wet = !!rain48 && !['dry', 'drizzle'].includes(rain48)
    const crop = cropLineFor(data, date, { draft, wet })
    const hidden = wet ? cropLineFor(data, date, { draft }) : null
    if (hidden && hidden.irrigation) notes.push(`crop-stage: irrigation line hidden (${hidden.id}), ${rain48} rain in the next 48 hours`)
    const inTheme = crop && model.theme && model.lead.type === 'theme' && model.theme.lines.includes(crop.text_hi)
    model.cropLine = crop && !inTheme && !inHead(crop.id) ? crop : null
    if (model.cropLine) { shownItems.push({ id: `crop-stage:${crop.id}`, source: crop.source_name }); if (crop.reviewed !== true) unreviewed.push(`crop-stage:${crop.id}`) }

    // Batch 31C: one more item every day (fair, else listings, else a money fact, else the crop-stage line)
    const printed = [...headIds, ...model.reminders.map((r) => r.id), ...(model.mela?.ids || []), ...(model.cropLine ? [model.cropLine.id] : [])]
    model.second = pickSecond(date, { data, listings, draft, env, themeDays: t.days, printed, today: { lead: model.lead.type, themeKind: model.theme?.kind, mela: model.mela, cropLine: model.cropLine } })
    if (model.second) { shownItems.push(...model.second.shown); for (const id of model.second.unreviewed) unreviewed.push(`second:${id}`) }

    const pollDay = (d) => [3, 6].includes(weekday(d))
    const urgent = ['warning', 'manual'].includes(model.lead.type)
    poll = pollDay(date) && !urgent ? pickPoll(data.polls, date) : null
    pollYesterday = pollDay(yesterday) ? await loadPoll() : null

    const theme = model.theme
    extraReport = [
      `lead: ${model.lead.type}${model.lead.type === 'theme' ? ` (${theme ? theme.kind : 'no theme'}${theme && theme.kind !== theme.wanted ? `, the ${theme.wanted} theme had no usable item` : ''})` : ''}`,
      ...model.lead.reasonLog.map((l) => `  ${l}`),
      `deadline reminder lines: ${model.reminders.length ? model.reminders.map((r) => r.id).join(', ') : 'none'}`,
      `tomorrow teaser: ${ahead.type === 'theme' ? (t.next ? t.next.kind : 'none') : ahead.type}`,
      `repetition check (theme items, last ${NO_REPEAT_DAYS} days): ${repeats(t.history).length ? `FAILED - ${repeats(t.history).join(', ')}` : 'passed, no item twice'}`,
      `weather advice: rule ${model.advice.ruleId || 'none'}${model.advice.reminder ? ' (short reminder, same rule more than 3 days)' : ''}; fired: ${model.advice.fired.join(', ') || 'none'}; held (reviewed:false): ${model.advice.held.join(', ') || 'none'}`,
      ...(model.mela ? [`mela reminder: ${model.mela.ids.join(', ')}`] : []),
      `crop-stage line: ${model.cropLine ? model.cropLine.id : 'none due today'}`,
      `second block: ${model.second ? `${model.second.kind} (${model.second.ids.join(', ')})` : 'none (nothing eligible today)'}`,
      `calendar runway: ${runway(data, date).map((r) => `${r.file} ${r.daysLeft} days (to ${r.lastDay})`).join('; ')}`,
      'mandi basis (change only over markets reporting on both days):',
      ...((mandi && mandi.shown) || []).map((c) => `  ${c.crop.en}: median of ${c.nMandis} markets on ${c.date}; ${c.delta == null ? `no change shown (fewer than ${BOX.minCommon} common markets)` : `${c.common} markets common with ${c.prevDate}`}`),
      'data items shown:',
      ...(shownItems.length ? shownItems.map((i) => `  ${i.id} - ${i.source}`) : ['  none']),
      `image: ${model.lead.type === 'theme' ? 'optional' : 'recommended'}`,
    ]
  }
  model.pollYesterday = pollYesterday
  model.hasPoll = !!poll
  model.pollQuestion = poll ? poll.question_hi : null
  notes.push(`poll: ${poll ? poll.id : 'none'}; yesterday result: ${pollYesterday ? `${pollYesterday.pct}%` : 'none'}`)
  notes.push(...extraReport)

  const division = divisionWeather(model)
  notes.push(division ? `pala watch: ${division.pala ? 'ON' : 'off'} (lowest district minimum ${division.tmin}, spread ${division.spread})` : 'pala watch: unknown (no weather)')
  let out = compose(model)
  // Batch 31NY: the new year lead gives up its last record while the post is above the target (two records at least)
  while (model.lead?.type === 'newyear' && out.chars > TARGET_CHARS) {
    const shorter = trimNewYear(model.lead)
    if (!shorter) break
    const gone = model.lead.items.at(-1).id
    model.lead = shorter
    out = compose(model)
    notes.push(`new year lead: ${gone} left out, the post was above ${TARGET_CHARS} characters`)
  }
  const violations = lint(out.text, { warning: !!officialWarning, expert: !!model.expert?.length, blocks: off ? [] : printedBlocks(model, out.opts, data) })

  const warn = draft && unreviewed.length ? `WARNING: --draft used ${unreviewed.length} UNREVIEWED item(s): ${unreviewed.join(', ')}. Do not post without checking them.` : null
  const report = [
    ...(warn ? [warn, ''] : []),
    `Morning message report for ${date} (IST)`,
    `generated: ${new Date().toISOString()}`,
    '',
    ...notes,
    `tithi: ${tithi.n} (${tithi.paksha}), sunrise ${tithi.sunrise.toISOString()}; Sagar ${SAGAR.lat}N ${SAGAR.lon}E`,
    festival ? `festival: ${festival.name_hi}${festivalFrom === 'events.json' ? ' (from events.json)' : ''}` : 'festival: none (data/morning/festivals.json has no verified entry for today)',
    `weather provider: ${PROVIDER_NAME}`,
    `data freshness: mandi ${mandi ? mandi.date : 'n/a'}, weather ${weather ? date : 'n/a'}`,
    `mandi date used: ${mandi ? `${mandi.date}${mandi.isYesterday ? ' (yesterday)' : ' (older than yesterday)'}` : 'none'}`,
    `weather cache age: ${weather && weather.fetchedAt && !Number.isNaN(Date.parse(weather.fetchedAt)) ? `${((Date.parse(now) - Date.parse(weather.fetchedAt)) / 3600000).toFixed(1)} hours (limit 8)` : 'not from the saved forecast'}`,
    '',
    `suspect data (not shown): ${suspect.length ? suspect.map((s) => `${s.crop} - ${s.reason}`).join('; ') : 'none'}`,
    `crops skipped: ${skipped.length ? skipped.map((s) => `${s.crop} - ${s.reason}`).join('; ') : 'none'}`,
    `unreviewed items used: ${unreviewed.length ? unreviewed.join(', ') : 'none'}`,
    `characters: ${out.chars} (target ${TARGET_CHARS}, hard limit ${HARD_CHARS})${out.dropped.length ? `; dropped to fit: ${out.dropped.join(', ')}` : ''}${out.overTarget ? `; above the ${TARGET_CHARS} target` : ''}`,
    `lint: ${violations.length ? `FAILED - ${violations.join('; ')}` : 'passed'}`,
    '',
    'thresholds used:',
    ...(off ? data.workRules.rules.map((r) => `  ${r.id}: ${JSON.stringify(r.when)}`) : [`  weather advice: ${JSON.stringify(ADVICE)}`, `  lead: mandi move ${MOVE.pct}% and Rs ${MOVE.rupees} over ${MOVE.minCommon}+ common markets; deadline leads at ${DEADLINE.leadDays.join(', ')} days left, else a reminder line from ${DEADLINE.windowDays} days (at most ${DEADLINE.maxReminders})`, `  mandi box: ${JSON.stringify(BOX)}`]),
    `  rain verdict (src/lib/weather/rainVerdict.js): dry under ${RV.DRY_BELOW_MM} mm, drizzle to ${RV.LIGHT_MIN_MM}, light to ${RV.MODERATE_MIN_MM}, moderate to ${RV.HEAVY_MIN_MM}, heavy above; chance (%) shown only from ${RV.PROB_SHOWN_MIN_MM} mm; spraying stop at ${RV.SPRAY_STOP_MM_6H} mm in 6 h or wind over ${RV.SPRAY_STOP_WIND_KMH} km/h, caution at ${RV.SPRAY_CAUTION_MM_24H} mm in 24 h; harvest stop at ${RV.HARVEST_STOP_MM_48H} mm in 48 h, caution at ${RV.HARVEST_CAUTION_MM_72H} mm in 72 h`,
    `  mandi: min ${MIN_MANDIS} mandis per crop, max one-step move ${MAX_MOVE_PCT}%, price band ${MEDIAN_BAND[0]}x-${MEDIAN_BAND[1]}x of the ${WINDOW_DAYS}-day median, up to 4 crops`,
    `  KVK phone shown: ${KVK_PHONE}`,
  ].join('\n')

  const pollTxt = poll ? pollText(poll, S.pollFileTitle) : ''
  return { warnings, taskSource, taskCalendar, taskFired: fired, message: out.text, poll: pollTxt, pollQuestionId: poll ? poll.id : null, report, model, compose: out, violations, warn, haveWeather: !!weather, haveMandi: !!mandi }
}

// Batch 17B: the saved forecast first (weather_cache_v2, Sagar cell, public anon key), direct Open-Meteo only if it is missing/old.
export const makeDefaultLoaders = ({ url, key, nowMs } = {}) => ({
  weather: (date) => loadWeather({ url, key, lat: SAGAR.lat, lon: SAGAR.lon, date, nowMs }),
  districts: (date) => loadDistrictsWeather({ districts: DISTRICTS, url, key, date, nowMs }),
  kvk: () => loadKvkAnswers({ url, key }), // Batch 29: [] when there are no keys (tests, fixtures) or the database function is not there yet
  sky: (date) => getSkyDays(SAGAR.lat, SAGAR.lon, date), // Batch 31
  sawaal: () => loadSawaal({ url, key }),
  listings: (date) => loadListings({ url, key, date }),
})
export const defaultLoaders = makeDefaultLoaders()
export { istDate }
