# Batch 31, Part A - ship steps

One step at a time. Do the next step only when the one before it worked. All commands go in **Git Bash**.

**Step 1. Run the tests.**

    cd ~/projects/ks-b31 && git checkout release-31a && node --test "tests/unit/*.test.mjs" 2>&1 | tail -40

Expected: `pass 1087`, `fail 2` (two old ones: the Mitra form test and the Batch 22 ship record test).

**Step 2. Put the code on main.** From this moment the next morning post uses it.

    cd ~/projects/ks-b31 && git fetch origin && git merge-base --is-ancestor origin/main release-31a && git push origin release-31a:main && git fetch origin && git rev-parse release-31a origin/main

The two long codes at the end must be the same. If the command stops early, `main` has moved: send Claude the output.

**Step 3. Check the website ship without changing anything.**

    cd ~/projects/ks-b31 && bash scripts/ship-prod-31.sh --dry-run --expect-live 38f721fe-b5f4-4d0e-b92f-1eb2ed02fa68

Expected near the end: `DRY RUN OK`. If it names a different live deployment, stop and send Claude the output.

**Step 4. Put the website change live.**

    cd ~/projects/ks-b31 && bash scripts/ship-prod-31.sh --expect-live 38f721fe-b5f4-4d0e-b92f-1eb2ed02fa68

Then open https://kissansahyog.com/fasal-salah/kam-pani and check the MSP date reads 30 September 2026.

**Step 5. Try the post once, at night.** GitHub, Actions, "Morning post", "Run workflow", branch `main`, leave "check_first" unticked.
Run it late in the evening so nobody mistakes it for the morning's post.

**Step 6. Read `report.txt`** in the run's files:
- `warnings` / runway lines: a data file about to run dry.
- `rotating slot`: which theme the day has.
- `mela reminder`, `pala watch`, `official warning`: normally "none" / "off".
- `violations`: must be empty.

## If something is wrong
- Morning post: `cd ~/projects/ks-b31 && git fetch origin && git checkout -B undo-31a origin/main && git revert --no-edit d923c64..release-31a && git push origin undo-31a:main`
- Website: `cd ~/projects/ks-b31 && bash scripts/rollback-prod-31.sh 38f721fe-b5f4-4d0e-b92f-1eb2ed02fa68`
