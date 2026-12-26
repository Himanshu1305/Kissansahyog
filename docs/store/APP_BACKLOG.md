# App backlog (updated 25 Dec 2026, Batch 33)

## Ready on `release-32`, waiting for the founder's yes to go live
- Website: `/delete-account`, new privacy page, "not a government service" + sources, no "free" wording, no install link in the app.
- Migration 0082: private story number hidden, weather tables closed, two broken admin tools fixed, listing position rounded (about 500 m, founder 25 Dec 2026).
- App: approximate location only. `MainActivity.java` must be compiled and tried on a phone (also Android 11 or older, if one is at hand).
- `session_enforced` ON: until then a listing or profile can be changed by anyone who knows the owner's id.

## Before Google's production review
1. Real app screenshots; reviewer e-mail login (founder sets the password).
2. Founder's decision on the public address. No production release before it.
3. Upload key backed up in two places outside the PC.
4. Lawyer review of the privacy page (founder decides whether to wait for it).
5. Gemini key on the paid tier? Decides one Data safety answer.

## Not blocking
1. Guide register demo still shows the sign-up without OTP (`GUIDE_OTP_LIVE = false`; the demo order must match the real sign-up first).
2. Staging database over its storage quota (answers 402).
3. Listings posted before 0082 keep their exact position until they are edited; rounding them needs a yes (it changes existing rows).
4. `resolve_village` / `fail_village` can be called by anyone.

## Batch 34 (26 Dec 2026)
- Done on `release-32`, not live: Browse categories in one row that opens, pages open at the top (Back keeps the place), a saved place without a name gets one.
- (0083 + 0084 on production 26 Dec 2026; website release ready) Admin tab "Follow-ups" (ended / ending, labour, no photo; WhatsApp to the farmer or a list to a Kisan Mitra; renew or close),
  and on My listings "Keep for 30 more days" + "Add photos". Needs migration 0083 BEFORE the website.
- Waiting for a yes: migration 0084. 22 of 43 live listings have no position (village not found on the map), so "Browse nearby" never shows them;
  they get the owner's saved position, and so do new ones.
- Later: automatic reminder messages (paid SMS / WhatsApp service with approved templates).
