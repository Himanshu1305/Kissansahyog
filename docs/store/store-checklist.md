# Google Play Console - what is left (updated 25 Dec 2026)

Done: LLP organisation account verified; app created (Hindi default, app, free of charge to install); version 0.1.0 (1) on **Internal testing**; name decided
(Kissan Sahyog / किसान सहयोग); account deletion live; upload key made.

| # | Step | Who | State |
|---|---|---|---|
| 1 | Website release (new privacy page, `/delete-account`, "not a government service", batch 32 clean-up job) | Claude, after a yes | ready on `release-32` |
| 2 | Migration 0082 on production, right after 1 | Claude, after a yes | tested |
| 3 | `session_enforced` ON | Claude, after a yes | waiting |
| 4 | New app build 0.1.1 (2) with the same changes, uploaded to Internal testing | Founder builds, Claude uploads | after 1-3 |
| 5 | Real screenshots from the phone (2-8), Hindi and English | Founder takes, Claude places | - |
| 6 | Reviewer login: an e-mail account on production; founder types the password himself | Founder | - |
| 7 | App content forms: privacy URL, app access, ads (none), rating, 18+, data safety, government app = **No**, financial = none, health = none, advertising ID = No | Claude, after a yes | texts ready |
| 8 | Store listing (hi-IN, en-IN), category Business, e-mail hello@kissansahyog.com, website kissansahyog.com | Claude, after a yes | texts ready |
| 9 | Founder's decision on the public address. **No production release before it.** | Founder | open |
| 10 | Upload key copied to two places outside the PC | Founder | open |
| 11 | Production, India only, staged roll-out | Claude, after a yes | last |

App access text for the reviewer: "Browsing needs no login. To test posting, profile and account deletion, open Login, choose
'Log in with email' and use the account given here. Mobile login sends an OTP to an Indian number, so please use the e-mail login."

Icon and feature graphics are ready in `docs/store/graphics/`. The staging package must never be uploaded.
