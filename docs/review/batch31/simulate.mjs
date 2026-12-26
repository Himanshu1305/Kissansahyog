// node docs/review/batch31/simulate.mjs [--no-cards] - writes SIMULATION.md (26 Dec to 20 Jan) and, without --no-cards, evidence/cards/*.png (not committed)
// and evidence/proof.json.
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { chromium } from '@playwright/test'
import { simulate } from '../../../tests/unit/helpers/sim31.mjs'
import { buildVoiceScript } from '../../../scripts/morning/voice/voiceScript.mjs'
import { cardData, renderCard } from '../../../scripts/morning/card/render.mjs'
import { themeBlock, weatherBlock } from '../../../scripts/morning/lib/compose.js'
import { weekday } from '../../../scripts/morning/lib/ist.js'
import { S } from '../../../scripts/morning/strings.hi.js'

const here = new URL('./', import.meta.url)
const runs = await simulate({ from: '2026-12-26', days: 26 })
const cell = (t) => String(t || '—').replace(/\|/g, '/').replace(/\n/g, ' ')
const rows = runs.map((r) => {
  const m = r.model, block = (themeBlock(m) || '').split('\n')
  const weather = weatherBlock(m).split('\n')[1]
  return [r.date, S.weekdays[weekday(r.date)], m.lead.type, block[1], m.theme?.title.replace(/\*/g, ''), weather, m.advice.ruleId + (m.advice.also ? ` + ${m.advice.also.ruleId}` : ''), m.cropLine?.text_hi, m.second ? `${m.second.kind} (${m.second.ids.join(', ')})` : '', m.pollQuestion, m.reminders.length ? `yes (${m.reminders.map((x) => x.days).join(', ')} days)` : 'no', r.message.length].map(cell)
})
const voice = runs.map((r) => buildVoiceScript(r.model).chars)
const reports = runs.map((r) => r.report.length)
const full = (d) => `### ${d}\n\n\`\`\`\n${runs.find((r) => r.date === d).message}\n\`\`\`\n`
writeFileSync(new URL('SIMULATION.md', here), `# Batch 31 and 31C - ${runs.length}-day simulation (${runs[0].date} to ${runs.at(-1).date})

Made by \`node docs/review/batch31/simulate.mjs\`, fully offline. **Weather, mandi prices, the warning (6 Jan), the manual lead (11 Jan), the extra
deadline (a made-up registration scheme) and the farmer questions are invented test inputs** (tests/fixtures/sim-31.json). Everything else is the real data files.

Planned situations: dry week (from 26 Dec), 3°C night (30 Dec), 4°C+ district spread (31 Dec), rain (1 Jan), cloudy (3-4 Jan), fewer than 3 common
markets (4-6 Jan), warning (6 Jan), manual lead (11 Jan), real mandi move (13 Jan) against flat weeks, the real crop-insurance date of 31 Dec (leads at 7, 3, 1 and 0 days, reminder lines
between) and the made-up one at 14 and 7 days.

| date | weekday | lead | lead or theme first line | theme title | weather line | risk | today's work line | second block | poll question | deadline reminder | chars |
|---|---|---|---|---|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}

- Characters: ${Math.min(...runs.map((r) => r.message.length))} to ${Math.max(...runs.map((r) => r.message.length))} (target 1100, hard limit 1400). Lint: ${runs.every((r) => !r.violations.length) ? 'passed every day' : 'FAILED'}.
- Voice script: ${Math.min(...voice)} to ${Math.max(...voice)} characters. Report: at most ${Math.max(...reports)} characters (the save function accepts 20000).
- Themes seen: ${[...new Set(runs.map((r) => r.model.theme?.kind).filter(Boolean))].join(', ')}. Weather risks seen: ${[...new Set(runs.map((r) => r.model.advice.ruleId))].join(', ')}.
- On lead days (deadline, warning, manual, mandi) the theme is computed but not shown.

## Full posts

${full('2026-12-26')}
${full('2026-12-30')}
${full('2027-01-03')}
`)
if (process.argv.includes('--no-cards')) { console.log(Math.min(...voice), Math.max(...voice), Math.max(...reports)); process.exit(0) }
const browser = await chromium.launch()
const proof = []
for (const d of ['2026-12-26', '2026-12-30', '2027-01-03', '2027-01-06', '2027-01-09', '2027-01-11', '2027-01-13']) {
  const r = runs.find((x) => x.date === d)
  const { png, overflow } = await renderCard(cardData(r.model), { browser })
  writeFileSync(new URL(`evidence/cards/card-${d}.png`, here), png)
  proof.push({ date: d, lead: r.model.lead.type, overflow: overflow.length, bytes: png.length, sha256: createHash('sha256').update(png).digest('hex') })
}
await browser.close()
writeFileSync(new URL('evidence/proof.json', here), `${JSON.stringify(proof, null, 1)}\n`)
console.log(Math.min(...voice), Math.max(...voice), Math.max(...reports), proof.map((p) => `${p.date}:${p.overflow}`).join(' '))
