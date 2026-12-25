# App backlog (25 Dec 2026)

Founder's decision (25 Dec 2026): build the app and test it on a real phone first; do these alongside the testing.

## A. Must be done before Google's production review
1. Listings / profiles can be changed by anyone who knows the owner's id while `session_enforced` is OFF (0081 closed this for account deletion only). Turn the switch ON, at the latest when the app is released.
2. Public account-deletion page + its URL in Data safety.
3. Privacy page: remove the "draft" note, cover the app, OTP/SMS provider and deletion. Lawyer review pending.
4. "Not a government app" line in the app with source links.
5. Precise location: Google announced a declaration for apps with ACCESS_FINE_LOCATION (policy date 27 Jan 2027). Prefer approximate only; test on Android 11 and older, where Capacitor's prompt asks for both.
6. Round "use my current location" on listings (about 1 km).
7. Store drafts: name "Kissan Sahyog" (double s, founder's final decision 25 Dec 2026; Hindi: किसान सहयोग), no "free", hello@kissansahyog.com, LLP as builder/maintainer, OTP login.
8. Real app screenshots; reviewer e-mail login (founder sets the password).
9. Founder's decision on the public address. No production release before it.
10. Upload key backed up in two places outside the PC.

## B. Same period, not blocking
1. `kisan_safalta.contact_phone` readable by the public (no published story has one today).
2. `weather_grid_requests` writable by anyone; `cache_weather_cell` accepts any values from anyone.
3. Admin tools `admin_answer_sawaal` and `get_whatsapp_optins` call `is_admin()`, which does not exist on production.
4. Remaining "Free Registration" / "free account" wording.
5. Guide register demo still shows the sign-up without OTP (`GUIDE_OTP_LIVE = false`).
6. Staging database over its storage quota (answers 402).
7. Website release with the photo clean-up of batch 32.
8. App: hide the footer "install app" link and /install inside the app.
