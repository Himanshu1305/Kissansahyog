// node docs/review/batch31d/simulate.mjs [--write] - the second block, 27 Dec 2026 to 31 Jan 2027, fully offline.
// Same synthetic weather, mandi rows and listings as the 31C simulation (tests/fixtures/sim-31.json); --write saves SIMULATION.md.
import { writeFileSync } from 'node:fs'
import { simulate, simData } from '../../../tests/unit/helpers/sim31.mjs'
import { weekday } from '../../../scripts/morning/lib/ist.js'
import { S } from '../../../scripts/morning/strings.hi.js'

const KINDS = ['fair', 'nearby', 'money', 'crop-stage', 'NONE']
export function summarize(runs) {
  const rows = runs.map((r) => ({ date: r.date, kind: r.model.second?.kind || 'NONE', ids: r.model.second?.ids.join(', ') || '', mela: r.model.mela?.ids.join(', ') || '', chars: r.message.length, lint: r.violations.length }))
  const count = Object.fromEntries(KINDS.map((k) => [k, rows.filter((r) => r.kind === k).length]))
  let longest = { kind: '', n: 0 }, n = 0
  rows.forEach((r, i) => { n = i && rows[i - 1].kind === r.kind ? n + 1 : 1; if (r.kind !== 'crop-stage' && n > longest.n) longest = { kind: r.kind, n } })
  let worst14 = 0
  for (let i = 0; i + 14 <= rows.length; i++) worst14 = Math.max(worst14, rows.slice(i, i + 14).filter((r) => r.kind === 'NONE').length)
  const line = `${rows.length} days: ${KINDS.map((k) => `${k} ${count[k]}`).join(', ')}; worst 14 days: ${worst14} NONE; longest same-kind run (not crop-stage): ${longest.kind} ${longest.n}; lint failures: ${rows.filter((r) => r.lint).length}`
  return { rows, line }
}

const span = { from: '2026-12-27', days: 36 }
const L = (id, category) => ({ id, category, village_name: 'Sagar', status: 'active', is_available: true, is_test_data: false, admin_disabled_at: null, expires_at: '2027-03-01T00:00:00Z' })
const LISTINGS = [L('a', 'equipment'), L('b', 'bhusa'), L('c', 'equipment')] // the three synthetic listings of the 31C test
const NEW = ['m05', 'm06', 'm07', 'm08', 'm09']
const oldFacts = () => { const d = simData(); return { ...d, moneyFacts: d.moneyFacts.filter((m) => !NEW.includes(m.id)) } }
const main = summarize(await simulate({ ...span, listings: LISTINGS }))
const bare = summarize(await simulate({ ...span, listings: [] }))
const mainBefore = summarize(await simulate({ ...span, listings: LISTINGS, data: oldFacts() }))
const bareBefore = summarize(await simulate({ ...span, listings: [], data: oldFacts() }))
const summary = `After the new facts, 3 synthetic listings: ${main.line}
After the new facts, NO listings:          ${bare.line}
Before the new facts, 3 synthetic listings: ${mainBefore.line}
Before the new facts, NO listings:          ${bareBefore.line}`
const table = ['| date | day | second block | item | fair reminder block | chars |', '|---|---|---|---|---|---|',
  ...main.rows.map((r) => `| ${r.date} | ${S.weekdays[weekday(r.date)]} | ${r.kind} | ${r.ids} | ${r.mela} | ${r.chars} |`)].join('\n')
console.log(table)
console.log(`\n${summary}`)
if (process.argv.includes('--write')) writeFileSync(new URL('SIMULATION.md', import.meta.url), `# Batch 31D - second block, 27 Dec 2026 to 31 Jan 2027

Made by \`node docs/review/batch31d/simulate.mjs --write\`, fully offline. **Weather, mandi prices, listings, the warning, the manual lead and the extra
deadline are invented test inputs** (tests/fixtures/sim-31.json). Money facts, schemes and fairs are the real data files.
The 31C fixture has no listings, so two cases are shown: none, and the three synthetic listings of the 31C test.

\`\`\`
${summary}
\`\`\`

Daily table (after the new facts, 3 synthetic listings):

${table}
`)
