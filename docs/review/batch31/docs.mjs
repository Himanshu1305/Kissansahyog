// node docs/review/batch31/docs.mjs - regenerates CROP_SOURCES.md, CONTENT_BANKS.md, WEATHER_RULES.md and HINDI_STRINGS.md from the data.
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { loadData } from '../../../scripts/morning/lib/generate.js'
import { windowOf, showDays } from '../../../scripts/morning/lib/cropStage.js'
import { S } from '../../../scripts/morning/strings.hi.js'

const here = new URL('./', import.meta.url)
const data = loadData()
const c = (t) => String(t ?? '—').replace(/\|/g, '/').replace(/\n/g, ' ')
const table = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.map(c).join(' | ')} |`).join('\n')}\n`
const state = (x) => (x.reviewed === true ? 'live' : '**held**')
const write = (f, t) => writeFileSync(new URL(f, here), t)

write('CROP_SOURCES.md', `# Batch 31 - crop-stage lines (data/morning/crop-stage.json)

Each line shows at most 3 times inside its window, only if live. Irrigation lines are hidden when light rain or more is forecast within 48 hours.
Sowing windows are from the ICAR-CRIDA district contingency plans (Sagar 2013, Panna 2013). The JNKVV advisory consulted is from December 2021.
**Someone at KVK Sagar (A.K. Dixit) should read this table.** Held lines never post.

${table(['id', 'state', 'window', 'show days', 'text', 'source', 'note'], data.cropStage.map((x) => [x.id, state(x), `${windowOf(x).from} to ${windowOf(x).to}`, showDays(x).join(', '), x.text_hi, `${x.source_name} ${x.source_url}`, x.note]))}
Not built (no official number found): cancelling by rainfall millimetres, fog-hour disease triggers, hail recovery.
The batch file asked for masoor at about 75 days; the official MP page says about 45, so 45 is used.
`)

const bank = (name, list, text) => `## ${name}: ${list.filter((x) => x.reviewed === true).length} live of ${list.length}\n\n${table(['id', 'state', 'text', 'source', 'note'], list.map((x) => [x.id, state(x), text(x), `${x.source_name} ${x.source_url}`, x.note]))}`
write('CONTENT_BANKS.md', `# Batch 31 - content banks

All source quotes were fetched again and matched on 24 Dec 2026. "live" means the builder checked it against the source; **no farm expert or the founder
has read these items yet.** To stop an item, set \`reviewed\` to false in its file. Minimums: sayings 24, saving tips 16, gyaan 16, pest signs 10.

${bank('Sayings (kahawat.json)', data.kahawat, (x) => x.kahawat_hi)}
${bank('Saving tips (saving-tips.json)', data.savingTips, (x) => x.text_hi)}
${bank('Gyaan (gyaan-farm.json)', data.gyaanFarm, (x) => x.text_hi)}
${bank('Pest signs (pest-signs.json)', data.pests, (x) => `${x.see_hi} → ${x.do_hi}`)}`)

write('WEATHER_RULES.md', `# Batch 31 - weather advice rules (data/morning/weather-advice.json)

One main risk a day, in this order: official warning, frost, rain, yellow rust, aphid, cold (animals), fog, else "no special risk". A second risk is added
only when it concerns something else. The same risk for more than 3 days becomes a one-line reminder. A missing value means the rule does not fire.

${table(['id', 'state', 'trigger', 'months', 'risk (first wording)', 'do', 'do not', 'source', 'note'], data.weatherAdvice.map((r) => [r.id, state(r), r.trigger, r.season_months?.join(',') || 'all', r.risk_hi[0], r.do_hi[0], r.dont_hi[0], `${r.source_name} ${r.source_url}`, r.note]))}`)

// HINDI_STRINGS: every string that is new or changed compared with origin/main
const old = await import(`data:text/javascript;base64,${execFileSync('git', ['show', 'origin/main:scripts/morning/strings.hi.js'], { maxBuffer: 1e7 }).toString('base64')}`)
const EN = [
  [/^division/, 'The one weather line for the division', 'weather block'], [/^pala|^officialWarning/, 'Frost risk / official warning line', 'weather block'],
  [/^advice/, 'Weather and field advice: heading, risk, also, do, do not, remember, no-weather fallback', 'weather block'], [/^expert/, 'Expert advice: source line and the reserved phrase', 'weather block, only with an expert record'],
  [/^lead/, "Today's most important thing: headline, deadline, where, source, mandi move, warning", 'lead block'], [/^teaser/, "Tomorrow's line", 'bottom of post'],
  [/^theme/, 'Theme heading of the day', 'theme block'], [/^scheme/, 'Scheme: for whom, next date, where, keep papers ready', 'Monday'], [/^festival/, 'Festival countdown', 'Tuesday'],
  [/^sawaal/, "Farmer's question and full-answer line", 'Wednesday'], [/^gyaan/, 'Try it on your field', 'Thursday'], [/^pest/, 'What to look for / what to do', 'Friday'], [/^saving/, 'Try it this week', 'Friday, when no pest sign'],
  [/^kahawat/, 'Saying: meaning, farm lesson, "folk saying", "not a forecast"', 'Saturday'], [/^recap/, 'Week summary lines', 'Sunday'], [/^cropLine/, "Today's work heading", 'crop-stage line'],
  [/^box/, 'Mandi box: heading, median with market count, change', 'mandi box'], [/^nearby|^listingCategory/, 'Nearby listings: category and place', 'Tuesday, Friday'],
  [/Words$|Units$/, 'Words the post checker refuses (not shown)', 'checker only'], [/^voice/, 'Spoken version', 'voice note / video'], [/^mela|^recapMela/, 'Fair countdown and reminders', 'Tuesday, reminders'], [/^linkLine/, 'The single link', 'bottom of post'],
]
const changed = Object.entries(S).filter(([k, v]) => JSON.stringify(old.S[k]) !== JSON.stringify(v))
write('HINDI_STRINGS.md', `# Batch 31 - new or changed Hindi strings (scripts/morning/strings.hi.js)

The English column says what each group of strings does; it is a description, not a word-for-word translation.

${table(['key', 'Hindi', 'English', 'where shown'], changed.map(([k, v]) => { const e = EN.find(([re]) => re.test(k)) || [null, '—', '—']; return [k, typeof v === 'string' ? v : Array.isArray(v) ? v.join(', ') : Object.values(v).join(', '), e[1], e[2]] }))}`)
console.log('ok', changed.length)
