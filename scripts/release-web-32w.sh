#!/usr/bin/env bash
# Website release 32w (App 0.1.4 code: search box with mic at the top, voice search, privacy text), one command. Git Bash on Windows:
#   cd ~/projects/Kissansahyog && git fetch origin release-32 && git show FETCH_HEAD:scripts/release-web-32w.sh > /tmp/release-web.sh && bash /tmp/release-web.sh
# Works in the separate folder ~/projects/ks-app (the main folder's code is not touched). Builds, checks, publishes, checks again; undoes itself on a failure.
# Results: out/web/ in the main folder (release.log, result.txt).
set -uo pipefail
DRYFLAG=""; [ "${1:-}" = "--dry-run" ] && DRYFLAG=1   # practice run: every check and the build, nothing is published
export npm_config_yes=true   # npx never waits for a hidden question
MAIN=~/projects/Kissansahyog; APP=~/projects/ks-app; BR=release-32
cd "$MAIN" || { echo "STOPPED: folder $MAIN not found"; exit 1; }
OUT="$MAIN/out/web"; mkdir -p "$OUT"; LOG="$OUT/release.log"; : > "$LOG"; echo RUNNING > "$OUT/result.txt"
stop() { echo "STOPPED: $1. The website was not changed." | tee "$OUT/result.txt"; echo "Just tell Claude: STOPPED, and this line."; exit 1; }
echo "== 1/4 checking your PC"
[ -f .env.production ] || stop "the file .env.production is missing"
for c in node npm npx curl git; do command -v $c > /dev/null || stop "$c is not installed"; done
echo "== 2/4 getting the newest code"
git fetch origin >> "$LOG" 2>&1 || stop "could not get the code from GitHub"
WANT=$(git rev-parse "origin/$BR") || stop "release code not found"
if [ -e "$APP/.git" ]; then git -C "$APP" checkout -q --force --detach "$WANT" >> "$LOG" 2>&1
else git worktree prune; git worktree add -f --detach "$APP" "$WANT" >> "$LOG" 2>&1; fi
[ "$(git -C "$APP" rev-parse HEAD)" = "$WANT" ] || stop "the code folder is not at the newest version"
cp .env.production "$APP/.env.production" || stop "could not copy the settings"
cd "$APP" || stop "folder $APP not found"
echo "== 3/4 installing parts"
LOCK=$(git hash-object package-lock.json)
if [ "$(cat node_modules/.ks-lock 2>/dev/null)" = "$LOCK" ]; then echo "already installed"
else npm ci --no-audit --no-fund >> "$LOG" 2>&1 || stop "installing failed"; echo "$LOCK" > node_modules/.ks-lock; fi
npx playwright install chromium >> "$LOG" 2>&1 || stop "the page builder (Chromium) could not be installed"
timeout 600 npx --yes wrangler whoami >> "$LOG" 2>&1
if ! timeout 120 npx --yes wrangler pages deployment list --project-name kissansahyog-prod >> "$LOG" 2>&1; then
  echo "Cloudflare needs you to log in: a browser page opens now, press Allow."
  npx --yes wrangler login || stop "Cloudflare login was not finished"
fi
echo "== 4/4 building, checking and publishing (20 to 40 minutes; keep this window open; a quiet screen is normal)"
bash scripts/ship-prod-32w.sh ${DRYFLAG:+--dry-run} >> "$LOG" 2>&1 < /dev/null; CODE=$?
if [ -n "$DRYFLAG" ] && [ $CODE = 0 ] && grep -q '^DRY RUN OK$' "$LOG"; then echo "PRACTICE OK commit=${WANT:0:7} time=$(date '+%Y-%m-%d %H:%M')" > "$OUT/result.txt"; echo; echo "PRACTICE OK - nothing was published. Tell Claude: PRACTICE OK"; exit 0; fi
if [ $CODE = 0 ] && grep -q '^SHIP OK' "$LOG"; then echo "DONE commit=${WANT:0:7} time=$(date '+%Y-%m-%d %H:%M')" > "$OUT/result.txt"; echo; echo "DONE - the website is updated and checked. Tell Claude: DONE"; exit 0; fi
if [ -n "$DRYFLAG" ] && grep -aq '^DRY RUN OK (' "$LOG"; then { echo "PRACTICE FOUND PROBLEMS (nothing was published):"; grep -a 'WARNING (pending' "$LOG" | cut -c1-300; } | tee "$OUT/result.txt"; echo "Copy the lines from PRACTICE FOUND PROBLEMS down and paste them to Claude."; exit 1; fi
WHY=$(grep -aE '^(SHIP STOPPED|SHIP FAILED|Why it failed|Why the ship failed|RESULT:)' "$LOG" | tail -4)
{ echo "NOT DONE"; echo "$WHY"; } | tee "$OUT/result.txt"
grep -a '^FAIL' "$LOG" | tail -8 | tee -a "$OUT/result.txt"
echo "Copy the lines from NOT DONE down and paste them to Claude."
exit 1
