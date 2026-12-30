// Batch 31NY - the warm line of a day that has no festival record (data/morning/special-days.json). Pure: the list is passed in.
import { hasStaleDeadline, approvalExpired } from './freshness.js'

export function specialDayFor(isoDate, list, { draft = false } = {}) {
  return (list || []).find((d) => d.date === isoDate && d.greet_hi && (d.reviewed === true || draft) && !approvalExpired(d, isoDate) && !hasStaleDeadline(d, isoDate)) || null
}
