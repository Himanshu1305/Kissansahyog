# Batch 31NY - ship steps

31NY adds a warm line under the date on 31 Dec and 1 Jan, and on 1 Jan the "most important thing" is "नए साल के पहले काम".

**It must be on main before 01:07 IST on 31 Dec.**

One step at a time. Do the next step only when the one before it worked. All commands go in **Git Bash**.

**Before anything: the database.** On 30 Dec at 14:10 IST the database (Supabase) refused requests with `http 402`:
"Service for this project is restricted ... exceed_storage_size_quota. The project owner must upgrade their plan or remove spend
caps to restore service." While this lasts, the morning run cannot read mandi prices and probably cannot save the post.
Fix it in the Supabase dashboard. Pushing this code does not fix it.

**Step 1. Run the tests.**

    cd ~/projects/ks-b31 && git checkout release-31ny && node --test "tests/unit/*.test.mjs" 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)|^✖" | sort -u

Expected on this computer: `tests 1204`, `pass 1198`, `fail 4`, `skipped 2`. The 4 are old: the Mitra form test
"Post: the choice stays in form state only...", the Batch 22 ship record test, "strings: every district word and name exists..."
and "privacy page: owner, builder and contact are right...". Any other name: stop and send it to Claude.

**Step 2. Put the code on main.**

    cd ~/projects/ks-b31 && git fetch origin && git rev-parse origin/main | tee /tmp/ks31ny-before.txt && git merge-base --is-ancestor origin/main release-31ny && git push origin release-31ny:main && git fetch origin && git rev-parse release-31ny origin/main

The first code printed is where main was: **copy it into a note** (needed for undo). The last two codes must be the same.
If the command stops early, `main` has moved: send Claude the output.

**Step 3. No manual morning run.** The scheduled run at about 01:07 IST on 31 Dec uses the new code. On the morning of 31 Dec,
check the post on the admin page `/admin/morning` (or ask Claude chat to read it from the database). The third line must be
"🌅 साल का आख़िरी दिन है। आपकी मेहनत को प्रणाम।". If there is no post for 31 Dec, the database block is the first thing to check:
after it is lifted, go to GitHub, Actions, "Morning post", "Run workflow", branch `main`.

## If something is wrong

Undo (paste the code you noted in step 2):

    cd ~/projects/ks-b31 && git fetch origin && git checkout -B undo-31ny origin/main && git revert --no-edit $(git rev-list --no-merges PASTE-THE-CODE-FROM-STEP-2..release-31ny) && git push origin undo-31ny:main
