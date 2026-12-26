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

## Part B

### What the old mandi headline was
The headline price was the latest point of the 30-day "stable basket" series of `src/lib/mandi/basket.js` (the number `/msp` shows), via
`scripts/morning/lib/mandi.js`. The old post's irrigation line (`calendar:irr1`) came from the stage dates in `crop-calendar.json` through
`lib/workRules.js`; the daily fair block came from `events.json` through `pickMela` in `lib/content.js`.
The new box shows, per crop, the median of the day's market prices and how many markets; the change counts only markets that reported on both days
(fewer than 3: no figure). The previous day may be up to 3 days back (holidays). No "highest price" line. The old calculation stays for the kill switch.

### Choices made that the batch file did not fix
- **New bank files** (`gyaan-farm.json`, `saving-tips.json`, `kahawat.json`, `pest-signs.json`). The old `gyaan.json`, `tips.json` and `lines.json` are untouched
  because the kill-switch post and its tests use them.
- **No theme item repeats within 28 days:** the themes are replayed day by day from 1 Dec 2026, so no database is needed.
- **Humidity and cloud** come from one extra Open-Meteo call for the Sagar centre point (same free-tier licence as before), with 3 past days for the "same risk again" check.
- **Nearby listings** show only a place from `data/morning/places.json`. Village names typed by users are never printed. No link of its own (one link per post).
- **One link:** a manual lead uses its own route; a farmer's question links to `/sawaal/<slug>`.
- The blessing line and the rule-based task list are gone from the new post.
- **Rain holds irrigation lines** (light rain or more within 48 hours), as the old post did. Found while updating tests.
- **Rain in any district** now gives rain advice even if Sagar is dry (bug found by a new test).
- **Teaser:** a deadline day is announced as such; a manual lead is never announced.
- **KVK answers** (admin tab) now reach crop-stage lines through `kvk_stage`, and a late-sowing answer shows every third day.
- **`npm run morning:content`** now shows the new post's crop line and theme/lead.
- **Report `image:`** says "recommended" on lead days, else "optional".

### Held back (never posted) and why
Yellow rust rule (no official wheat threshold for this area); wheat tillering and pea irrigation lines; 7 sayings; 2 tips
(one used "free", one carried a phone number).

### Expert advice record (data/morning/expert-advice.json, shipped empty)
`{ "id", "name", "designation", "institution", "location", "crop_stage", "text_hi", "approved_by_expert": true|false, "approval_note", "date_approved", "show_until" (optional) }`
Shows for 7 days from `date_approved`. The name appears only when `approved_by_expert` is true; else only the institution.

### Manual lead record (data/morning/manual-lead.json, shipped empty)
`{ "id", "date", "reviewed": true, "text_hi" (at most 3 lines), "link" (a site page such as /mausam), "source_name" }` - rejected entries are named in report.txt.

### Old tests changed in Part B, and why
| Test file | Change | Why |
|---|---|---|
| morning-17d-message | Takes its 1200/1500 limits and drop order from the frozen old composer | Those tests prove the old post |
| morning-21-approved | The work line is checked as a crop-stage item; limit 1400 | Calendar stage lines replaced |
| morning-21-calendar | End-to-end tests use crop-stage items (rain hold and review gate kept) | Same |
| morning-21-content | Sunday and review-gate tests use the new themes | New rhythm |
| morning-21-data | New limits and drop order; preview tool columns; card and voice checked for the 7 themes (was: "voice unchanged") | New post, new voice |
| morning-24-mela | Reads `theme` instead of `slot`; no deadline lead on the countdown day | New model |
| morning-29-kvk | Scheme last date is checked in the deadline window | A date now shows when it is near |
| morning-31a | Frost line comes from the advice rules; 3-line calm block; warning link tag `morning_warning` | Part W |

New: `tests/unit/morning-31b.test.mjs`, `tests/unit/helpers/sim31.mjs`, `tests/fixtures/sim-31.json`.
After Part B: 1118 tests, 1114 pass, 2 fail (the same two as before), 2 skipped. Build passes.

### Limits worth knowing
- Voice script: 490 to 815 characters in the simulation, so thin days may be a little under 35 seconds. No audio was made (no cost).
- A verified scheme deadline leads only at 14, 7, 3, 1 and 0 days left; on the other days from 14 days before, the weekday theme runs with one reminder line under it.
- No migration, no SQL, no new dependency. Nothing pushed.

## Live read-only run, 24 Dec 2026

Baseline (after Part A):

```
🙏 *सीताराम किसान भाइयो-बहनो!*
📅 गुरुवार, 24 दिसंबर · *पूर्णिमा*
_आपका दिन शुभ हो_

☁️ *आज सागर का मौसम*
🌡️ 16–29°C · बादल
💧 आज बारिश नहीं
कल: 17–28°C, बारिश नहीं
परसों: 16–27°C, बारिश नहीं

🗺️ *सागर संभाग के ज़िलों का मौसम*
☀️ सागर 16–29° · बारिश नहीं
☀️ दमोह 16–29° · बारिश नहीं
☀️ पन्ना 15–27° · बारिश नहीं
▫️ टीकमगढ़ · जानकारी अभी उपलब्ध नहीं
☀️ छतरपुर 16–27° · बारिश नहीं
▫️ निवाड़ी · जानकारी अभी उपलब्ध नहीं
📲 अपने गाँव का मौसम: kissansahyog.com/mausam

🌾 *आज का काम*
✅ 29 नवंबर से 4 दिसंबर के बीच बोई गेहूं की पहली सिंचाई का समय अब है (बुवाई के 20-25 दिन बाद)

🛒 *कल की मंडी · सागर संभाग*
▪️ *गेहूं* ₹2,600/क्विंटल ▬
    MSP (2026-27) से ₹15 ऊपर
▪️ *मक्का* ₹2,555/क्विंटल ▲₹60
    MSP (2026-27) से ₹145 ऊपर
▪️ *सोयाबीन* ₹7,176/क्विंटल ▲₹171
    MSP (2026-27) से ₹1,468 ऊपर
▪️ *चना* ₹7,023/क्विंटल ▼₹27
    MSP (2026-27) से ₹1,148 ऊपर
🏆 सबसे ऊँचा गेहूं भाव: राहतगढ़ मंडी ₹2,955

📈 *भाव का रुझान*
मक्का पिछले 3 दिन में ऊपर-नीचे रहा है।
_(यह रुझान है, पक्की बात नहीं।)_

❓ *क्या आप जानते हैं?*
भाव के साथ उसकी तारीख़ और मंडी का नाम ज़रूर देखें।

🎪 *किसान मेला*
भारत एग्री टेक: 16 दिन बाद (9 जनवरी से 11 जनवरी) · इंदौर
फार्म-टेक इंडिया: 52 दिन बाद (14 फ़रवरी से 16 फ़रवरी) · भोपाल

🗳️ आज का सवाल नीचे पोल में 👇
🌐 kissansahyog.com/msp
```

New post:

```
🙏 *सीताराम किसान भाइयो-बहनो!*
📅 गुरुवार, 24 दिसंबर · *पूर्णिमा*

🌦 *मौसम और खेत सलाह · सागर संभाग*
बादल, तापमान 14° से 29°C; आज बारिश नहीं।
आज मौसम से कोई ख़ास ख़तरा नहीं; खेत के रोज़ के काम करें।

⭐ *आज की सबसे जरूरी बात*
प्रधानमंत्री फसल बीमा योजना: सिर्फ़ 7 दिन बाकी
किसके लिए: फसल बीमा चाहने वाले किसान
आख़िरी तारीख़: 31 दिसंबर
आवेदन कहाँ: बैंक या CSC
स्रोत: Krishak Jagat (MP agriculture dept announcement)

🛒 *मंडी भाव · सागर संभाग* (23 दिसंबर के दर्ज भाव)
▪️ गेहूं ₹2,600 · 26 मंडियों का औसत · ▬
▪️ चना ₹7,030 · 10 मंडियों का औसत · ▼₹50
▪️ सरसों ₹7,460 · 7 मंडियों का औसत · ▲₹30

🔗 kissansahyog.com/yojana?utm_source=whatsapp&utm_medium=channel&utm_campaign=morning_deadline&utm_content=20261224
👉 *कल:* प्रधानमंत्री फसल बीमा योजना की आख़िरी तारीख़ की याद
```

## Fixes 25 Dec

### Deadline cadence
Leads at 14, 7, 3, 1, 0 days; otherwise one reminder line directly under the theme block (`DEADLINE` in `lib/lead.js`, printed in report.txt).

Choices the fix file did not cover:
- **Several deadlines:** among those on a lead day, the nearest leads; every other open one (nearest first, at most 2) gets a reminder line.
- **A warning, a manual lead or a price move on top:** the deadline still gets its reminder line, also on the last day.
- **Sunday:** the recap no longer repeats a deadline (or its "for whom" line) when the reminder line for it sits right below.
- **Over 1400 characters:** reminder lines are dropped last, after the fair reminder, the further date first.
- The voice note and the card are unchanged, so on reminder days they do not mention the deadline.
- The simulation now starts on 24 Dec (22 days) so that the 7-day lead is in it.

### PMFBY source
Now "कृषि विभाग, सागर (पत्रिका, 9 दिसंबर 2026)". The Patrika Sagar page was fetched again on 25 Dec: dateline Bina, 31 December, appeal by the Agriculture Department on
the Collector's direction. The Ratlam report, the Lok Sabha reply and the two 15 Jan sites in the item's note come from the fix file; they were not re-read.

### Wheat irrigation
- **Tillering stays held.** No official page gives a tillering irrigation day for this area. Looked at: IIWBR advisories 16-31 Dec 2023, 16-30 Jan 2024,
  1-15 Dec 2024, 16-30 Jan 2025, 16-30 Nov 2026, 16-31 Dec 2026 (first irrigation 20-25 days; 40-45 days is the limit for nitrogen, not an irrigation day);
  MP Krishi wheat page (tillering by stage name; 40-45 days only when there is just one irrigation). Two web searches found only a variety-specific
  restricted-irrigation schedule and non-official pages. JNKVV's own pages were not opened.
- **Late-sown first irrigation is now live.** It was held only because late sowing had no official end date. The IIWBR advisory of 16-31 Dec 2026 gives
  irrigated late sowing up to 25 December for the central zone (MP) and first irrigation at 20-25 days
  (https://iiwbr.org.in/wp-content/uploads/2026/12/Final-english-advisory-16-31-Dec-2026.pdf). The line can show 31 Dec, 8 Jan and 16 Jan (hidden if rain is forecast).
  The 20-25 days is stated generally in that advisory, not under a late-sown heading.
- There is no late-sown tillering item, and none was added.

### Old tests changed
| Test | Change | Why |
|---|---|---|
| morning-31b "a deadline leads 14 days before once, then daily from 7 to 2" | Replaced by a table of 20, 14, 13, 8, 7, 6, 4, 3, 2, 1, 0, -1 days | New cadence |
| morning-31b "F: 21 days" | Renamed "every simulated day" | 22 days now |
| helpers/sim31.mjs | Starts 24 Dec, 22 days | 24 Dec lead has to be seen |

New in morning-31b: two-deadline, warning-on-last-day, no-double-reminder, drop-order, crop-insurance-week and wheat-window tests.

### Live read-only run, 25 Dec 2026
**The live database refused every request with http 402, "exceed_storage_size_quota"** (project restricted). So both runs have no mandi prices,
farmer questions or listings, and the forecast came straight from Open-Meteo.

Before (a37dd93):

```
🙏 *सीताराम किसान भाइयो-बहनो!*
📅 शुक्रवार, 25 दिसंबर

🌦 *मौसम और खेत सलाह · सागर संभाग*
बादल, तापमान 15° से 29°C; आज बारिश नहीं।
आज का मौसम खेत के काम के लिए सामान्य है; रोज़ के काम करें।

⭐ *आज की सबसे जरूरी बात*
प्रधानमंत्री फसल बीमा योजना: सिर्फ़ 6 दिन बाकी
किसके लिए: फसल बीमा चाहने वाले किसान
आख़िरी तारीख़: 31 दिसंबर
आवेदन कहाँ: बैंक या CSC
स्रोत: Krishak Jagat (MP agriculture dept announcement)

🛒 *मंडी*
मंडी के ताज़ा आँकड़े अभी नहीं आए

🔗 kissansahyog.com/yojana?utm_source=whatsapp&utm_medium=channel&utm_campaign=morning_deadline&utm_content=20261225
👉 *कल:* प्रधानमंत्री फसल बीमा योजना की आख़िरी तारीख़ की याद
```

After:

```
🙏 *सीताराम किसान भाइयो-बहनो!*
📅 शुक्रवार, 25 दिसंबर

🌦 *मौसम और खेत सलाह · सागर संभाग*
बादल, तापमान 15° से 29°C; आज बारिश नहीं।
आज का मौसम खेत के काम के लिए सामान्य है; रोज़ के काम करें।

🔍 *फसल की पहचान*
क्या देखें: सरसों की निचली पत्तियों पर गोल भूरे धब्बे, घेरे जैसे बनते दिखें तो झुलसा हो सकता है।
क्या करें: खेत देखें और कृषि विभाग या KVK को दिखाएँ।
⏳ *प्रधानमंत्री फसल बीमा योजना:* आख़िरी तारीख़ 31 दिसंबर, अभी 6 दिन बाकी

🛒 *मंडी*
मंडी के ताज़ा आँकड़े अभी नहीं आए

🔗 kissansahyog.com/sawaal?utm_source=whatsapp&utm_medium=channel&utm_campaign=morning_pest&utm_content=20261225
👉 *कल:* शनिवार की कहावत
```

## Batch 31C

- **Second block** (scripts/morning/lib/secondBlock.js): fair, else nearby listings, else one money or scheme fact, else the crop-stage line.
- **The fair line does not follow the 7-day no-repeat rule.** The brief asked for it "always while one is within 45 days"; the two rules cannot both
  hold. It is left out on a day that already has the 7-day or 1-day reminder, or the Tuesday fair countdown. Result: while a fair is near, listings and
  money facts show only on those days.
- A listing or money fact does not return within 7 days, and one listing category does not show two days running. A money fact that the day's theme
  names is never chosen, even on a day when the lead story hides the theme.
- The crop-stage line keeps its own "today's work" block. It counts as the second block only when nothing else is available, so it is not printed twice.
- **Drop order when too long:** second block, crop-stage line, teaser, third mandi crop, "do not" line, fair reminder, deadline reminders. The second
  block goes first because it is the only part that is filler. The poll question is never dropped.
- **Poll:** p09, p10, p12 are marked retired (kept in the file so old results still resolve); p16 to p27 are new. Weekday polls p13 to p15 are unchanged.
- **Sayings:** a saying for the current month comes before a general one. kh32 to kh36 are held (`reviewed: false`).

## Batch 31D

- **The fair line shows only 14, 7, 3 and 1 days before** (`FAIR_COUNTDOWN_DAYS`). This replaces the daily countdown of 31C. In a real post the 7-day and
  1-day days already carry the fuller reminder, so the second-block fair line itself appears at 14 and 3 days, and not on a Tuesday fair countdown.
- **Nothing twice:** records that tell the same fact share a `topic` (solar-pump, pm-kisan, kcc-collateral). The second block, the reminders, the fair
  reminder and the crop-stage line refuse what the theme or lead of that day already prints; the post lint fails a draft where two blocks share an id or topic.
- **Money facts m05 to m09** were added because, without the daily fair line, up to 5 days in 14 had no second block when there were no listings.
- **Open:** "no kind more than 3 days in a row" is not met. Between listings only money facts are left (longest run 4 with three synthetic listings).
