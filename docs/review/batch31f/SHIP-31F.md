# Batch 31F - ship steps

31F makes the daily post less repetitive: no empty lines, rain advice only for real rain, no price printed twice, no price from a handful of
mandis, one short line for old prices, seven wordings per weather warning. It also removes "(Raju)" from the voice label on the admin page.

One step at a time. Do the next step only when the one before it worked. All commands go in **Git Bash**.

**Step 1. Run the tests.**

    cd ~/projects/ks-b31 && git checkout release-31f && node --test "tests/unit/*.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)|^✖" | sort -u

Expected on this computer: `fail 4`, all old: the Mitra form test "Post: the choice stays in form state only...", the Batch 22 ship record test,
"strings: every district word and name exists..." and "privacy page: owner, builder and contact are right...". The last two fail only because
Windows saves these files with different line endings. Any other name: stop and send it to Claude.

**Step 2. Put the code on main.** From this moment the next morning post uses it. This also updates the website (the admin label):
Cloudflare does that by itself from main.

    cd ~/projects/ks-b31 && git fetch origin && git rev-parse origin/main | tee /tmp/ks31f-before.txt && git merge-base --is-ancestor origin/main release-31f && git push origin release-31f:main && git fetch origin && git rev-parse release-31f origin/main

The first code printed is where main was: **copy it into a note** (needed for undo). The last two codes must be the same.
If the command stops early, `main` has moved: send Claude the output.

**Step 3. Try the post once.** After the morning post is already on the Channel: GitHub, Actions, "Morning post", "Run workflow", branch `main`,
leave "check_first" unticked. Then read `report.txt` in the run's files: `lint: passed`, `voice: edge ...`, and no `WARNING` line.
Also look at `lead:`, `second block:`, `mandi date used:` and `crops skipped:`. A crop marked `thin` was left out because too few mandis reported.

If `voice:` says `kept the stored one`, or the run says the post is already marked as posted, today's voice was not replaced. That is not a fault:
check `report.txt` of the next morning's run instead.

## If something is wrong

Undo (paste the code you noted in step 2):

    cd ~/projects/ks-b31 && git fetch origin && git checkout -B undo-31f origin/main && git revert --no-edit $(git rev-list --no-merges PASTE-THE-CODE-FROM-STEP-2..release-31f) && git push origin undo-31f:main
