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
import { compose, lint, pickBlessing, TARGET_CHARS, HARD_CHARS, KVK_PHONE } from './compose.js'
import { pickSlot, pickMela, festivalToday, contentOff } from './content.js'
import { pickPoll, pollText, yesterdayLine } from './poll.js'
import { applyKvk, loadKvkAnswers } from './kvk.js'
import { auditData, auditWarnings } from './freshness.js'
import { divisionWeather } from './division.js'
import { BANNERS } from '../../../src/content/kamPani.js'

const DATA_DIR = new URL('../../../data/morning/', import.meta.url)
export function loadData(dir = DATA_DIR) {
  const j = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
  return {
    workRules: j('work-rules.json'), msp: j('msp-reference.json').entries, procurement: j('procurement-windows.json'), schemes: j('scheme-calendar.json'),
    festivals: j('festivals.json'), tips: j('tips.json'), gyaan: j('gyaan.json'), lines: j('lines.json'), polls: j('polls.json'), pollResults: j('poll-results.json'),
    events: j('events.json'), cropCalendar: j('crop-calendar.json'), moneyFacts: j('money-facts.json'), // Batch 21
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

  // mandi
  let mandi = null, mandiNote = '', suspect = [], skipped = [], flag = null
  try {
    const got = await loaders.mandi(date)
    flag = got.flag
    const pick = chooseDate(got.rows, yesterday)
    if (!pick) mandiNote = `OMITTED: no Sagar-division price rows in the last 3 days up to ${yesterday} (rows read: ${got.rows.length}, filter ${flag})`
    else {
      const sum = summarize(got.rows, pick.date)
      suspect = sum.suspect; skipped = sum.skipped
      if (!sum.shown.length) mandiNote = `OMITTED: data date ${pick.date} had no crop with prices from ${MIN_MANDIS}+ mandis that passed the checks`
      else { mandi = { ...sum, date: pick.date, isYesterday: pick.isYesterday }; mandiNote = `OK: data date ${pick.date}${pick.isYesterday ? ' (yesterday)' : ' (OLDER than yesterday, labelled in the message)'}, filter ${flag}, ${sum.shown.length} crop(s) shown` }
    }
  } catch (e) { mandiNote = `OMITTED: could not read mandi data (${e.message})` }
  notes.push(`mandi: ${mandiNote}`)

  // tasks
  const day0 = weather ? weather.days[0] : null
  const open = sowingOpen(date, BANNERS.sowing.validUntil)
  const off = contentOff(env)
  let tasks, fired, taskSource = null, taskCalendar = null
  if (off) {
    // MORNING_CONTENT=off: the old single sowing rule, exactly as before Batch 21
    ;({ tasks, fired } = pickTasks(data.workRules, day0, { sowingOpen: open, verdict }))
    notes.push('content: OFF (MORNING_CONTENT=off) - old weekday slot map, old headings, old single sowing rule')
  } else {
    // Batch 31: the weather block carries the pala line now, so the old cold task is not repeated under it (the kill switch keeps it)
    const rules = { ...data.workRules, rules: data.workRules.rules.filter((x) => x.id !== 'cold') }
    const r = pickDayTasks(rules, data.cropCalendar, date, day0, { sowingOpen: open, verdict }, { draft })
    ;({ tasks, fired } = r); taskSource = r.source; taskCalendar = r.calendar
    for (const id of r.unreviewed) unreviewed.push(`calendar:${id}`)
    if (r.calendar && r.calendar.hidden.length) notes.push(`irrigation line hidden (${r.calendar.hidden.join(', ')}): 48-hour rain is light or more, the static rain line is shown instead`)
  }
  // Batch 27: stale deadlines in the data are held back by the pickers; the audit says which ones, and which files are running dry
  let warnings = []
  try { warnings = off ? [] : auditWarnings(auditData(data, date)) } catch (e) { warnings = [`WARNING freshness: the data audit itself failed (${String(e && e.message).slice(0, 100)}); the post was made without it`] }
  for (const w of warnings) notes.push(w)
  for (const n of kvkNotes) { notes.push(n); if (n.startsWith('WARNING')) warnings.push(n) } // Batch 29
  notes.push(`aaj ka kaam: ${tasks.length ? `rules fired: ${fired.join(', ')}` : 'OMITTED: no rule fired'}`)

  // tithi / festival / blessing / poll
  const tithi = tithiAt(date)
  let festival = (data.festivals || []).find((f) => f.verified === true && f.date === date) || null
  let festivalFrom = 'festivals.json'
  if (!festival && !off) { // Batch 24: the approved festivals of events.json (reviewed, near) also give today's greeting
    const fe = festivalToday(date, data, draft)
    if (fe) { festival = fe.festival; festivalFrom = 'events.json'; if (fe.unreviewed) unreviewed.push(`festival:${festival.id}`) }
  }
  const blessing = pickBlessing(data.lines.blessing, date, draft)
  if (blessing && blessing.reviewed !== true) unreviewed.push(`blessing:${blessing.id}`)
  const poll = pickPoll(data.polls, date, { weekdays: !off })
  let yRes = null
  try { yRes = loaders.yesterdayPoll ? await loaders.yesterdayPoll(date) : data.pollResults[yesterday] || null } catch { yRes = null }
  const pollYesterday = yesterdayLine(yRes, data.polls)
  notes.push(`poll: ${poll ? poll.id : 'none'}; yesterday result: ${pollYesterday ? `${pollYesterday.pct}%` : 'none'}`)

  // Batch 31: an official weather warning, only when one is actually supplied (there is no feed yet, so this stays silent)
  let officialWarning = null
  try { officialWarning = loaders.warnings ? await loaders.warnings(date) : null } catch { officialWarning = null }
  if (officialWarning && !officialWarning.text_hi) officialWarning = null
  notes.push(`official warning: ${officialWarning ? `supplied (${officialWarning.source_name || 'no source named'})` : 'none supplied'}`)

  const model = { legacy: off, officialWarning, date, tithi, festival, blessing, pollYesterday, weather, verdict, tasks, mandi, mspEntries: data.msp, procurement: data.procurement, districts }
  const slot = pickSlot(date, { draft, data, summary: mandi, sowingValidUntil: BANNERS.sowing.validUntil, env })
  model.slot = slot
  if (slot) for (const id of slot.usedUnreviewed) unreviewed.push(`${slot.kind}:${id}`)
  notes.push(`rotating slot: ${slot ? slot.kind : 'none today'}`)
  const mela = pickMela(date, { draft, data, env, countdownShown: !!slot && slot.kind === 'mela' }) // Batch 31: the 7-day / 1-day reminder only
  model.mela = mela
  if (mela) for (const id of mela.usedUnreviewed) unreviewed.push(`mela:${id}`)
  notes.push(off ? 'mela: OFF (MORNING_CONTENT=off)' : mela ? `mela reminder: ${mela.ids.join(', ')}` : 'mela reminder: none (only 7 days and 1 day before a fair)')

  const division = divisionWeather(model)
  notes.push(division ? `pala watch: ${division.pala ? 'ON' : 'off'} (lowest district minimum ${division.tmin}, spread ${division.spread})` : 'pala watch: unknown (no weather)')
  const out = compose(model)
  const violations = lint(out.text)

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
    `characters: ${out.chars} (target ${TARGET_CHARS}, hard limit ${HARD_CHARS})${out.dropped.length ? `; dropped to fit: ${out.dropped.join(', ')}` : ''}${out.overTarget ? '; above the 1200 target' : ''}`,
    `lint: ${violations.length ? `FAILED - ${violations.join('; ')}` : 'passed'}`,
    '',
    'thresholds used:',
    ...data.workRules.rules.map((r) => `  ${r.id}: ${JSON.stringify(r.when)}`),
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
})
export const defaultLoaders = makeDefaultLoaders()
export { istDate }
