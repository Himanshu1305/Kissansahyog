// Batch 31 - two views of the data for tests written before it:
//  OLD_CAL: the wheat calendar as it was while its stage lines still fired (they are retired in the shipped file), to keep the engine covered.
//  founderOnly(data): without the items the Batch 31 builder added from sources (those carry verified_by, not a founder approval).
import { readFileSync } from 'node:fs'
export const OLD_CAL = JSON.parse(readFileSync(new URL('../../fixtures/crop-calendar-pre-b31.json', import.meta.url), 'utf8'))
export const isB31 = (x) => String(x?.verified_by || '').startsWith('Batch 31')
export const founderOnly = (d) => ({ ...d, events: d.events.filter((x) => !isB31(x)), schemes: d.schemes.filter((x) => !isB31(x)), moneyFacts: d.moneyFacts.filter((x) => !isB31(x)) })
