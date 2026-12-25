#!/usr/bin/env bash
# Builds the signed Android app (live database) in a separate folder, ~/projects/ks-app. Git Bash on Windows.
#   cd ~/projects/Kissansahyog && git fetch origin release-32 && git show FETCH_HEAD:scripts/build-app.sh > /tmp/build-app.sh && bash /tmp/build-app.sh
# KS_BRANCH=<branch> builds another branch. Never touches the main folder's code, the website, a database or Google Play.
# Results (not in git): ~/Downloads/KissanSahyog-test.apk, and out/app/ in the main folder (apk, aab, build.log, result.txt).
set -Eeuo pipefail
MAIN=~/projects/Kissansahyog
APP=~/projects/ks-app
BR=${KS_BRANCH:-release-32}
KEY_SHA=55d3d128151313edfef1629a45524807b70ea0b2d7df0c86d753ab2d50b769d2   # public fingerprint of the upload key (docs/store/KEYSTORE_README.md)
cd "$MAIN"
OUT="$MAIN/out/app"; mkdir -p "$OUT"; LOG="$OUT/build.log"; : > "$LOG"
echo "RUNNING" > "$OUT/result.txt"
STEP="start"
stop() { trap - ERR; echo "STOPPED at: $STEP - ${1:-see build.log}" | tee "$OUT/result.txt"; echo "Just tell Claude: STOPPED. The details are saved, nothing to copy."; exit 1; }
trap 'stop' ERR
say() { STEP="$1"; echo; echo "== $1"; echo "== $1" >> "$LOG"; }

say "1/5 checking your PC"
[ -f .env.production ] || stop "the file .env.production is missing"
[ -f android/keystore.properties ] || stop "the signing settings are missing"
command -v node > /dev/null || stop "Node is not installed"
command -v npm > /dev/null || stop "npm is not installed"
FREE=$(df -Pk "$MAIN" | awk 'NR==2 { for (i = 2; i <= NF; i++) if ($i ~ /^[0-9]+%$/) { print int($(i-1)/1048576); exit } }')
[ "${FREE:-99}" -ge 5 ] || stop "only $FREE GB free on the disk, 5 GB needed"

say "2/5 getting the newest app code"
git fetch origin "$BR" >> "$LOG" 2>&1 || stop "could not get the code from GitHub (internet or GitHub login)"
WANT=$(git rev-parse FETCH_HEAD)
if [ -e "$APP/.git" ]; then git -C "$APP" checkout -q --force --detach "$WANT" >> "$LOG" 2>&1
else git worktree prune; git worktree add -f --detach "$APP" "$WANT" >> "$LOG" 2>&1; fi
[ "$(git -C "$APP" rev-parse HEAD)" = "$WANT" ] || stop "the code folder is not at the newest version"
cp .env.production "$APP/.env.production"
cp android/keystore.properties "$APP/android/keystore.properties"
cd "$APP"
node scripts/android/find-jdk.mjs >> "$LOG" 2>&1 || stop "Java 21 not found"
node --input-type=module -e "import { findSdk } from './scripts/android/find-jdk.mjs'; if (!findSdk()) process.exit(1)" >> "$LOG" 2>&1 || stop "Android SDK not found"

say "3/5 installing parts (a few minutes the first time)"
LOCK=$(git hash-object package-lock.json)
if [ "$(cat node_modules/.ks-lock 2>/dev/null || true)" = "$LOCK" ]; then echo "already installed"
else npm ci --no-audit --no-fund >> "$LOG" 2>&1 || stop "installing failed"; echo "$LOCK" > node_modules/.ks-lock; fi

say "4/5 building and signing (5 to 15 minutes; a quiet screen is normal)"
rm -f android/ks-apks/ks-production-release.*
npm run android:release >> "$LOG" 2>&1 || stop "the build failed"
APK=android/ks-apks/ks-production-release.apk; AAB=android/ks-apks/ks-production-release.aab
[ -s "$APK" ] && [ -s "$AAB" ] || stop "the build finished but the app file is missing"
if grep -q UNSIGNED "$LOG"; then stop "the app was built but not signed"; fi

say "5/5 checking the signature and saving the app"
SIG=$(node --input-type=module -e "
import { findJdk21, findSdk } from './scripts/android/find-jdk.mjs'
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'
const bt = path.join(findSdk(), 'build-tools'); const v = fs.readdirSync(bt).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop()
const r = spawnSync(path.join(findJdk21(), 'bin', process.platform === 'win32' ? 'java.exe' : 'java'), ['-jar', path.join(bt, v, 'lib', 'apksigner.jar'), 'verify', '--print-certs', process.argv[1]], { encoding: 'utf8' })
console.log((r.stdout || '').match(/SHA-256 digest: ([0-9a-f]{64})/)?.[1] || 'unknown')" "$APK" 2>> "$LOG") || SIG=unknown
[ "$SIG" = "$KEY_SHA" ] || [ "$SIG" = unknown ] || stop "the app is signed with the wrong key"
cp "$APK" ~/Downloads/KissanSahyog-test.apk
cp "$APK" "$AAB" "$OUT/"
trap - ERR
echo "DONE commit=$(git rev-parse --short HEAD) signature=$([ "$SIG" = "$KEY_SHA" ] && echo ok || echo not-checked) time=$(date '+%Y-%m-%d %H:%M')" > "$OUT/result.txt"
echo; echo "DONE - the app is in your Downloads folder: KissanSahyog-test.apk"
