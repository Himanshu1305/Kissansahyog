# Batch 32 - account deletion (25 Dec 2026)

**Problem.** `delete_account` left the e-mail login and the photo files behind. While `session_enforced` is OFF it also accepted any profile id from anyone, and those ids are visible in public listing rows. Confirmed on a scratch database, not on a real site.

**Fix.** Migration 0081: always needs the person's own live session; removes profile, listings, login, sign-in records and the daily-update sign-up of an OTP-proven number in one step; queues and returns the photo paths. The app removes the files; `scripts/sweep-deleted-photos.mjs` (every 2 hours, existing workflow) removes any left over.

**Decisions**
1. `session_enforced` stays OFF. This function checks the session by itself.
2. People whose login is older than OTP have no session and are asked to log in once more before deleting.
3. Admin accounts cannot be deleted from the Profile page.
4. A photo another listing still uses is not removed.
5. Kept: feedback, success stories, questions and complaints, because they are not linked to an account. The public deletion page must say these are removed on e-mail request.
6. Kept: admin action log rows (ids only).

**Still open (same cause, other functions).** While `session_enforced` is OFF, other user functions (`update_profile`, `delete_my_listing`, `close_listing`, `set_my_listing_disabled`, `create_listing_with_location` and more) still trust the id they are sent.

**Tests.** `sql-test.sql` on Postgres 16 with the repo's migrations (0071, 0072 and 0078 skipped: they need pg_cron / Vault): all checks pass; the old function deletes an account with no login. Unit tests: `tests/unit/account-deletion-32.test.mjs`. NOT done: any run on staging (its database answers 402, over its storage quota) or on a phone.
