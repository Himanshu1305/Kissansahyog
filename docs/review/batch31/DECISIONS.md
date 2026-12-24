# Batch 31 - decisions

## Batch number
The last ship tag is ship-20, but batches up to 30 are on main without tags. This stays batch 31.

## Part A
- **Runway (A1).** The code already warned 30 days before a data file runs dry. That is stricter than the asked 21, so it stays.
- **Items added to reach 31 March 2027.** Schemes and money facts were added from sources read on 24 Dec 2026. They are marked reviewed/verified with
  `verified_by: "Batch 31 builder..."`, not as founder approvals. **Founder: please read them** in `data/morning/scheme-calendar.json`,
  `money-facts.json` and `events.json`. Set `reviewed`/`verified` to false for any you do not want.
- **KCC 4% line** stops on 31 Dec 2026: the figure is confirmed for 2025-26 only.
- **PMFBY rabi last date (31 Dec 2026)** is confirmed from press reports citing the gazette, not from an official page. No extension was found.
- **MSP date** is 30 Sep 2026 (Akashvani and DD News). The PIB release page refused our fetcher, so its link in `msp-reference.json` is unopened: check it in a browser.
- **Frozen irrigation line (A2).** The three stage lines are retired (`stages_retired`). The dated static lines still work until their own end dates
  (s02 now ends 24 Dec because it quoted the irrigation days). **Until Part B's crop-stage lines, many days have no "work" line.** This also means
  the admin "KVK questions" irrigation-day answers have no effect on the post until Part B applies them to the new crop-stage items.
- **Old "cold" work rule** stays in the data file; the new post skips it because the weather block now carries the pala line.
- **Kill switch.** `MORNING_CONTENT=off` still gives the old post byte for byte. The old composer is frozen in `scripts/morning/lib/composeLegacy.js`.
- **Fairs (A5).** `state` and `why_hi` were added to the two Madhya Pradesh fairs. A fair of a state not in the neighbour list is never shown.
- **Link (A6).** Checked on the live site: `/msp?utm_...` redirects to `/msp/?utm_...` with the tags kept and answers 200.
- **Site change.** Only `src/content/kamPani.js` (the MSP date). The site therefore needs a ship: `SHIP-31A.md`.

## Old tests changed, and why
| Test file | Change | Why |
|---|---|---|
| morning-21-approved | Checks the founder-approved items only (builder additions filtered out and checked in a new test); uses the old wheat calendar | New sourced items; stage lines retired |
| morning-21-content | Tuesday is `mela` | Founder decision (A5) |
| morning-21-data | MSP date 30 Sep; drop order without `weatherNext` | A3; the next-days weather line is gone |
| morning-24-mela | Rewritten | The daily fair block is gone (A5) |
| morning-27-fresh | 120-day sweep asserts no retired stage line fires; the run-dry check uses the old calendar | A2 |
| morning-29-kvk | Irrigation-day effect tested on the old calendar | A2 |
| rain-verdict-17b | Composer takes rain from `division.js` (built on rainVerdict) | A4 |

New: `tests/unit/morning-31a.test.mjs`, `tests/unit/helpers/preB31.mjs`, `tests/fixtures/crop-calendar-pre-b31.json`.

## Tests
Before (clean origin/main): 1080 tests, 1075 pass, 3 fail, 2 skipped. After Part A: see SHIP-31A.md. The two failures that remain
(`mitra-22-ui` line endings on Windows; `ship-prod-22` needs a record file that is not in git) happen on a clean origin/main too.
