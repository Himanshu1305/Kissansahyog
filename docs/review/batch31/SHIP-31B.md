# Batch 31, Part B - ship steps

One step at a time. Do the next step only when the one before it worked. All commands go in **Git Bash**.
Part B contains Part A. **If you have not done SHIP-31A.md steps 3 and 4 (the website ship), do them after step 2 below.**
Read the new content tables first if you can: CONTENT_BANKS.md, WEATHER_RULES.md, CROP_SOURCES.md.

**Step 1. Run the tests.**

    cd ~/projects/ks-b31 && git checkout release-31b && node --test "tests/unit/*.test.mjs" 2>&1 | tail -40

Expected: `pass 1120`, `fail 2` (two old ones: the Mitra form test and the Batch 22 ship record test).

**Step 2. Put the code on main.** From this moment the next morning post uses it.

    cd ~/projects/ks-b31 && git fetch origin && git rev-parse origin/main | tee /tmp/ks31b-before.txt && git merge-base --is-ancestor origin/main release-31b && git push origin release-31b:main && git fetch origin && git rev-parse release-31b origin/main

The first code printed is where main was: **copy it into a note** (needed for undo). The last two codes must be the same.
If the command stops early, `main` has moved: send Claude the output.

**Step 3. Try the post once, in the evening.** GitHub, Actions, "Morning post", "Run workflow", branch `main`, leave "check_first" unticked.
This saves over today's post and rebuilds the voice and video (a small ElevenLabs cost), so do it after the morning post is already on the Channel.

**Step 4. Read `report.txt`** in the run's files:
- `lead:` what leads today and why.
- `repetition check`: must say passed.
- `mandi basis`: how many markets each price stands on.
- `data items shown`: the source of every line.
- `lint: passed` must be there. `WARNING` lines: send them to Claude.

## If something is wrong
- Fastest, without code: GitHub, Settings, Secrets and variables, Actions, Variables: set `MORNING_CONTENT` to `off` (the old post). Delete the variable to switch back.
- Undo the code: `cd ~/projects/ks-b31 && git fetch origin && git checkout -B undo-31b origin/main && git revert --no-edit PASTE-THE-CODE-FROM-STEP-2..release-31b && git push origin undo-31b:main`
