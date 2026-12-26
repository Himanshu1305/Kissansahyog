# Batch 31C - ship steps

One step at a time. Do the next step only when the one before it worked. All commands go in **Git Bash**.

**Before anything: the database is restricted (seen 26 Dec 2026).** Supabase answers every read with HTTP 402,
`exceed_storage_size_quota`. Open the Supabase dashboard, check Usage, and restore service (free up storage or upgrade the plan).
Until then the post has no mandi prices or listings and cannot be saved, so do step 3 only after service is back.

**Step 1. Run the tests.**

    cd ~/projects/ks-b31 && git checkout release-31c && node --test "tests/unit/*.test.mjs" 2>&1 | tail -40

Expected on this computer: `fail 4`, all old: the Mitra form test, the Batch 22 ship record test, "strings: every district word ..." and
"privacy page ...". The last two fail only because Windows saves these files with different line endings. Any other name: stop and send it to Claude.

**Step 2. Put the code on main.** From this moment the next morning post uses it.

    cd ~/projects/ks-b31 && git fetch origin && git rev-parse origin/main | tee /tmp/ks31c-before.txt && git merge-base --is-ancestor origin/main release-31c && git push origin release-31c:main && git fetch origin && git rev-parse release-31c origin/main

The first code printed is where main was: **copy it into a note** (needed for undo). The last two codes must be the same.
If the command stops early, `main` has moved: send Claude the output.

**Step 3. Try the post once.** GitHub, Actions, "Morning post", "Run workflow", branch `main`, leave "check_first" unticked.
This saves over today's post and rebuilds the voice and video (a small ElevenLabs cost), so do it after the morning post is already on the Channel.

**Step 4. Read `report.txt`** in the run's files: `lead:`, `second block:`, `mandi date used:`, and `lint: passed`. `WARNING` lines: send them to Claude.

**Later.** Send SAYINGS_FOR_REVIEW.md to Shri Dixit. The five new sayings stay off until approved.

## If something is wrong

Undo the batch (paste the code you noted in step 2):

    cd ~/projects/ks-b31 && git fetch origin && git checkout -B undo-31c origin/main && git revert --no-edit PASTE-THE-CODE-FROM-STEP-2..release-31c && git push origin undo-31c:main
