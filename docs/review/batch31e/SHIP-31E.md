# Batch 31E - ship steps (includes 31D)

31E sits on top of 31D, so this push ships **both**. Use this file instead of SHIP-31D.md.
31D tunes the second block of the post. 31E replaces the paid ElevenLabs voice with the free Edge Hindi voices (male and female, picked by date).

While this batch was built, Batch 34 reached `main`. It is merged into `release-31e` (no file in common with 31D or 31E), so step 2 adds
only 31D and 31E.

One step at a time. Do the next step only when the one before it worked. All commands go in **Git Bash**.

**Step 1. Run the tests.**

    cd ~/projects/ks-b31 && git checkout release-31e && node --test "tests/unit/*.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)|^✖" | sort -u

Expected on this computer: `fail 4`, all old: the Mitra form test, the Batch 22 ship record test, "strings: every district word ..." and
"privacy page ...". The last two fail only because Windows saves these files with different line endings. Any other name: stop and send it to Claude.

**Step 2. Put the code on main.** From this moment the next morning post uses it.

    cd ~/projects/ks-b31 && git fetch origin && git rev-parse origin/main | tee /tmp/ks31e-before.txt && git merge-base --is-ancestor origin/main release-31e && git push origin release-31e:main && git fetch origin && git rev-parse release-31e origin/main

The first code printed is where main was: **copy it into a note** (needed for undo). The last two codes must be the same.
If the command stops early, `main` has moved: send Claude the output.
This batch changes a workflow file. If the push is refused because the GitHub login lacks `workflow` permission, send Claude (chat) the exact message.

**Step 3. Try the post once.** After the morning post is already on the Channel: GitHub, Actions, "Morning post", "Run workflow", branch `main`,
leave "check_first" unticked. Then read `report.txt` in the run's files: the `voice:` line must say `edge`, and the post page must show a saved voice.
Also look at `lead:`, `second block:`, `mandi date used:`, `lint: passed`, and send any `WARNING` line to Claude.

If `voice:` says `kept the stored one`, or the run says the post is already marked as posted, today's voice was not replaced. That is not a fault:
check `report.txt` of the next morning's run instead.

**Step 4. A few days later**, after 3 clean mornings with a voice saved each day **and `voice: edge` in each `report.txt`**.
If any of them says `voice: elevenlabs`, do not delete or cancel anything: Edge is not working from GitHub; send Claude that line.

1. GitHub, Settings, Secrets and variables, Actions: delete `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL`.
2. ElevenLabs dashboard: check Usage by API key, to be sure no other project uses the key.
3. Cancel the subscription.

Until you delete the key, ElevenLabs is still used (and paid) on a day when both Edge voices fail.
After you delete it, such a day has a post and card but no voice and no video; the four early tries keep trying.

## If something is wrong

Undo both batches (paste the code you noted in step 2):

    cd ~/projects/ks-b31 && git fetch origin && git checkout -B undo-31e origin/main && git revert --no-edit $(git rev-list --no-merges PASTE-THE-CODE-FROM-STEP-2..release-31e) && git push origin undo-31e:main
