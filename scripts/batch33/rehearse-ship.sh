#!/usr/bin/env bash
# Batch 23 - rehearses scripts/ship-prod-33.sh and scripts/rollback-prod-33.sh end to end against STUBS. Nothing here can reach the internet or production:
#   * a stub `curl` (node) answers every request from local state/files and REFUSES (exit 6, logged) any host other than the three the scripts name; it never opens a socket;
#   * stub `wrangler`/`npx`/`npm`/`sleep`; a `git` wrapper that blocks `git push`; the node helper scripts (verify, prod-env guard, ...) are tiny stubs in a temporary copy of the repo
#     (except in the size cases, where the REAL scripts/batch10f/predeploy-size-check.mjs runs);
#   * the temporary copy has its own local bare "origin" folder (a path on this disk), the real git binary works inside it;
#   * the fake production "site" is a copy of this repo's own dist/ (a real Batch 23 `npm run build:prod` output), so the real bundle gates run on real files.
# Usage: bash scripts/batch23/rehearse-ship.sh   (writes docs/review/batch33/evidence/ship-rehearsal.txt, exit 0 only if every assertion passed)
set -uo pipefail
REPO=/home/claude/kissansahyog
OUT="${OUT:-$REPO/docs/review/batch33/evidence/ship-rehearsal.txt}"
REAL_GIT="$(command -v git)"
REAL_DIST="$REPO/dist"
[ -f "$REAL_DIST/index.html" ] || { echo "need a built dist/ in the repo (npm run build:prod) for the rehearsal"; exit 2; }
OLD_ID="3c7be25f-78e5-4059-ba5e-0d04d5611e26"   # the Batch 22 production deployment (live now, the rollback target)
NEW_ID="11111111-2222-3333-4444-555555555555"
BASE="$(mktemp -d)"
trap 'rm -rf "$BASE"' EXIT
FAILS=0; PASSES=0
mkdir -p "$(dirname "$OUT")"; : > "$OUT"
log()  { printf '%s\n' "$*" | tee -a "$OUT" >/dev/null; printf '%s\n' "$*"; }
assert() { # desc, then a command whose exit status is the verdict
  local d="$1"; shift
  if "$@" >/dev/null 2>&1; then PASSES=$((PASSES+1)); log "  ASSERT PASS: $d"; else FAILS=$((FAILS+1)); log "  ASSERT FAIL: $d"; fi
}

# ------------------------------------------------------------------ stubs
make_stubs() { # $1 = bin dir
  local B="$1"; mkdir -p "$B"
  cat > "$B/curl" <<'JS'
#!/usr/bin/env node
const fs = require('fs'), path = require('path')
const S = process.env.STUB_DIR, REPO = process.env.STUB_REPO
const rd = (f, d = '') => { try { return fs.readFileSync(path.join(S, f), 'utf8').trim() } catch { return d } }
const has = (f) => fs.existsSync(path.join(S, f))
const log = (f, l) => fs.appendFileSync(path.join(S, f), l + '\n')
const a = process.argv.slice(2)
let method = 'GET', out = null, wo = null, head = false, url = null
for (let i = 0; i < a.length; i++) {
  const x = a[i]
  if (x === '-X') method = a[++i]
  else if (x === '-o') out = a[++i]
  else if (x === '-w') wo = a[++i]
  else if (x === '-H' || x === '-d' || x === '--max-redirs') i++
  else if (/^-[sSLI]+$/.test(x)) { if (x.includes('I')) head = true }
  else if (/^https?:\/\//.test(x)) url = x
}
if (!url) { console.error('stub curl: no url'); process.exit(2) }
const u = new URL(url), host = u.hostname
const ALLOWED = ['kissansahyog.com', 'eltmcznjcqiahqhjvpjg.supabase.co', 'api.cloudflare.com']
if (!ALLOWED.includes(host)) { log('blocked.log', 'BLOCKED real host: ' + url); console.error('stub curl: BLOCKED (not a stubbed host): ' + host); process.exit(6) }
log('curl.log', method + ' ' + host + u.pathname)
let status = 200, ctype = 'text/html', body = ''
const json = (o, s = 200) => { status = s; ctype = 'application/json'; body = JSON.stringify(o) }
const istToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
let p = decodeURIComponent(u.pathname)
const DIST = path.join(REPO, 'dist')
const RD = process.env.STUB_REAL_DIST   // the "live" (previous-batch) site before the deploy: real chunks of this repo's own dist
if (host === 'api.cloudflare.com') {
  const live = rd('live_id')
  const m = p.match(/\/projects\/kissansahyog-prod(?:\/deployments\/([0-9a-f-]+)(\/rollback)?)?$/)
  if (!m) json({ success: false, errors: ['bad path'] }, 404)
  else if (!m[1]) json({ success: true, result: { canonical_deployment: { id: live, deployment_trigger: { metadata: { commit_hash: '0123456789abcdef' } } } } })
  else if (m[2] && method === 'POST') {
    log('rollback.log', 'POST rollback to ' + m[1])
    fs.writeFileSync(path.join(S, 'live_id'), m[1])
    if (m[1] === rd('old_id')) { for (const f of ['deployed', 'deployed_old_html']) { try { fs.unlinkSync(path.join(S, f)) } catch {} } }
    json({ success: true, result: {} })
  } else json({ success: true, result: { id: m[1], environment: 'production', latest_stage: { status: 'success' }, created_on: '2026-11-07T00:00:00Z', deployment_trigger: { metadata: { commit_hash: 'e46b586' } } } })
} else if (host.endsWith('.supabase.co')) {
  const missing = rd('db_missing').split(/\s+/).filter(Boolean)
  const m = p.match(/^\/rest\/v1\/rpc\/(\w+)$/)
  if (m && method === 'POST') {
    log('rpc.log', m[1])
    if (['my_mitra_choice_open', 'set_my_mitra_on_offer', 'admin_mitra_statement', 'admin_list_mitra_ads','admin_kvk_list','morning_kvk_answers','admin_grant_admin','app_register_email'].includes(m[1])) {
      if (missing.includes(m[1]) || missing.includes('all')) json({ code: 'PGRST202', message: 'Could not find the function public.' + m[1] }, 404)
      else json({ code: 'P0001', message: 'not_admin' }, 400)
    } else if (m[1] === 'get_active_announcements') json([])
    else json({ message: 'unknown' }, 404)
  } else if (p === '/rest/v1/mandi_monthly_history') json([])
  else if (p === '/rest/v1/mandi_prices') {
    log('prices.log', method + ' ' + u.search)
    if (method !== 'GET') json({ message: 'stub: price table is read-only here' }, 405)
    else if (has('price_http_fail')) json({ message: 'boom' }, 500)
    else {
      const age = Number(rd('price_age', '0'))
      const d = new Date(Date.parse(istToday() + 'T00:00:00Z') - age * 86400000).toISOString().slice(0, 10)
      json([{ price_date: d }])
    }
  } else json({ message: 'unknown' }, 404)
} else {
  const deployed = has('deployed')
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.json': 'application/json', '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.txt': 'text/plain' }
  const OLDHTML = '<html><head><script type="module" src="/assets/index-OLDOLD11.js"></script></head><body>old site</body></html>'
  const distMain = () => (fs.readFileSync(path.join(RD, 'index.html'), 'utf8').match(/\/assets\/index-[A-Za-z0-9_-]*\.js/) || [''])[0]
  let buf = null
  const B22 = ['my_mitra_choice_open', 'set_my_mitra_on_offer', 'admin_mitra_statement', 'mitra-statement']
  if (p === '/api/otp/config') { const flip = deployed && has('otp_flips_after'); json({ otp_required: true, session_enforced: flip }) }
  else if (p === '/api/admin/sms-balance') { status = 401; ctype = 'application/json'; body = '{"error":"unauthorized"}' }
  else if (p === '/assets/index-OLDOLD11.js') { body = fs.readFileSync(path.join(RD, distMain()), 'utf8') + '\n/* old main */' ; ctype = 'text/javascript' }
  else if (/^\/assets\/.*\.js$/.test(p) && !deployed) {
    // before the deploy the "live" site is the previous batch: the same real chunks (so the Batch 22 markers are in them), unless a case removes the markers
    const f = path.join(RD, p)
    if (!fs.existsSync(f)) { status = 404; body = 'not found' }
    else { let t = fs.readFileSync(f, 'utf8'); if (has('b22_missing')) for (const m of B22) t = t.split(m).join('removed_marker'); body = t; ctype = 'text/javascript' }
  }
  else if (!deployed || has('deployed_old_html')) {
    body = OLDHTML
    if (/^\/assets\//.test(p)) { status = 404; body = 'not found' }
  } else if (head) {
    const h = fs.readFileSync(path.join(DIST, '_headers'), 'utf8').split('\n').find((l) => /content-security-policy/i.test(l)) || ''
    body = 'HTTP/2 200\r\ncontent-type: text/html\r\n' + h.trim() + '\r\n\r\n'
  } else {
    const tries = [p, p + '/index.html', p + '.html', p.replace(/\/$/, '') + '/index.html']
    let f = null
    for (const t of tries) { const q = path.join(DIST, t); if (q.startsWith(DIST) && fs.existsSync(q) && fs.statSync(q).isFile()) { f = q; break } }
    if (!f && /\.(js|css|svg|webp|png|xml|json|txt)$/.test(p)) { status = 404; body = 'not found' }
    else {
      f = f || path.join(DIST, 'index.html'); ctype = types[path.extname(f)] || 'text/html'; buf = fs.readFileSync(f)
      if (ctype === 'text/html' && has('live_stale_html') && (p === '/' || p === '/msp')) buf = Buffer.concat([buf, Buffer.from('<p>कल का भाव (21/11)</p>')])
      if (ctype === 'text/html' && has('live_no_placeholder') && p === '/msp') buf = Buffer.from(buf.toString('utf8').split('data-testid="snapshot-placeholder"').join('data-x="gone"'))
      if (/\.js$/.test(p) && has('live_labels_missing')) buf = Buffer.from(buf.toString('utf8').split('mandi_price_today').join('removed_label'))
    }
  }
  if (buf) body = buf
}
function W(d) { d = Buffer.from(d); let o = 0; while (o < d.length) { try { o += fs.writeSync(1, d, o) } catch (e) { if (e.code !== 'EAGAIN') throw e } } }
const bodyBuf = Buffer.isBuffer(body) ? body : Buffer.from(body)
if (out && out !== '/dev/null') fs.writeFileSync(out, bodyBuf); else if (!out) W(bodyBuf)
if (wo) W(wo.split('\\n').join('\n').replace('%{http_code}', String(status)).replace('%{content_type}', ctype))
JS
  cat > "$B/wrangler" <<'SH'
#!/usr/bin/env bash
S="$STUB_DIR"
if [ "$1 $2 $3" = "pages deployment list" ]; then
  echo "| Id | Environment | Branch | Source |"; echo "| $(cat "$S/old_id") | Production | main | e46b586 |"
  [ "$(cat "$S/live_id")" != "$(cat "$S/old_id")" ] && echo "| $(cat "$S/live_id") | Production | main | other |"
  exit 0
fi
if [ "$1 $2" = "pages deploy" ]; then
  echo "DEPLOY $*" >> "$S/deploys.log"
  [ -f "$S/deploy_fail" ] && { echo "stub wrangler: deploy failed"; exit 1; }
  [ -d dist ] || { echo "stub wrangler: no dist"; exit 1; }
  touch "$S/deployed"; [ -f "$S/main_unchanged" ] && touch "$S/deployed_old_html"
  cat "$S/new_id" > "$S/live_id"; echo "Deployment complete (stub)"; exit 0
fi
echo "stub wrangler: unsupported: $*" >&2; exit 1
SH
  cat > "$B/npx" <<'SH'
#!/usr/bin/env bash
[ "$1" = wrangler ] || { echo "stub npx: only wrangler" >&2; exit 1; }
shift; exec wrangler "$@"
SH
  cat > "$B/npm" <<'SH'
#!/usr/bin/env bash
S="$STUB_DIR"
[ "$1 $2" = "run build:prod" ] || { echo "stub npm: unsupported: $*" >&2; exit 1; }
echo "BUILD build:prod" >> "$S/build.log"
[ -f "$S/build_fail" ] && { echo "stub npm: build failed"; exit 1; }
rm -rf dist; cp -r "$STUB_REAL_DIST" dist
grep -rl wzxtqbqlahyahsnoqqva dist 2>/dev/null | xargs -r sed -i 's/wzxtqbqlahyahsnoqqva/eltmcznjcqiahqhjvpjg/g'
# cases that put a forbidden string into the built static HTML (the gate must stop the ship before any deploy)
[ -f "$S/bad_msp_badge" ] && printf '<span class="ks-date-badge">x</span>' >> dist/msp/index.html
[ -f "$S/bad_msp_kal" ] && printf '<p>कल का भाव (21/11)</p>' >> dist/msp/index.html
[ -f "$S/bad_home_kal" ] && printf '<p>कल का भाव</p>' >> dist/index.html
[ -f "$S/bad_chana_pichla" ] && printf '<p>पिछला भाव (14/11)</p>' >> dist/msp/chana/index.html
[ -f "$S/bad_other_page" ] && printf '<p>पिछला भाव (14/11)</p>' >> dist/about/index.html
[ -f "$S/no_msp_placeholder" ] && sed -i 's/data-testid="snapshot-placeholder"/data-x="gone"/g' dist/msp/index.html
echo "Prerendering 279 routes"; echo "Prerendered 279/279 routes. Failed: 0 (0 via fallback)"
exit 0
SH
  printf '#!/usr/bin/env bash\necho "sleep $*" >> "$STUB_DIR/sleep.log"\nexit 0\n' > "$B/sleep"
  cat > "$B/git" <<'SH'
#!/usr/bin/env bash
for a in "$@"; do [ "$a" = push ] && { echo "push $*" >> "$STUB_DIR/push.log"; [ -f "$STUB_DIR/push_fail" ] && exit 1; }; done
exec "$STUB_REAL_GIT" "$@"
SH
  chmod +x "$B"/*
}

# ------------------------------------------------------------------ a fresh temporary copy of the repo for each case
setup_case() { # sets T R S B O ; $1 = "realsize" to run the REAL predeploy-size-check.mjs
  T="$(mktemp -d -p "$BASE")"; R="$T/repo"; S="$T/state"; B="$T/bin"; O="$T/origin.git"
  mkdir -p "$S" "$R" "$T/home"; make_stubs "$B"
  echo "$OLD_ID" > "$S/old_id"; echo "$OLD_ID" > "$S/live_id"; echo "$NEW_ID" > "$S/new_id"
  "$REAL_GIT" init -q --bare "$O"
  mkdir -p "$R/scripts/lib" "$R/scripts/batch10f" "$R/scripts/batch11a" "$R/functions/api/otp" "$R/functions/api/admin" "$R/functions/lib" "$R/public" "$R/src" "$R/docs/review/batch22/evidence/prod-ship"
  for f in scripts/ship-prod-33.sh scripts/rollback-prod-33.sh scripts/lib/prerender-rule.sh; do cp "$REPO/$f" "$R/$f"; done
  for f in scripts/verify-batch9-live.mjs scripts/check-prod-env.mjs scripts/check-no-localhost-dist.mjs scripts/batch10f/predeploy-size-check.mjs scripts/batch11a/prod-probes.mjs scripts/prerender.mjs scripts/gen-sitemaps.mjs; do
    printf 'process.exit(0)\n' > "$R/$f"
  done
  [ "${1:-}" = realsize ] && cp "$REPO/scripts/batch10f/predeploy-size-check.mjs" "$R/scripts/batch10f/predeploy-size-check.mjs"
  # the re-prerender stubs print the same lines as the build stub
  printf 'console.log("Prerendering 279 routes"); console.log("Prerendered 279/279 routes. Failed: 0 (0 via fallback)")\n' > "$R/scripts/prerender.mjs"
  # the verify stub: writes the snapshot file when asked (a crafted one if state/snapshot.json exists), fails the "after" gate when state/gate_fail exists
  cat > "$R/scripts/verify-batch9-live.mjs" <<'JS'
import fs from 'node:fs'
const a = process.argv.slice(2); const g = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : '' }
fs.appendFileSync(process.env.STUB_DIR + '/verify.log', 'verify ' + g('--label') + ' ' + g('--checks') + '\n')
if (g('--checks') === 'snapshot') { const f = process.env.STUB_DIR + '/snapshot.json'; fs.writeFileSync(g('--snapshot'), fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '{"pages":{}}') }
if (g('--label') === 'prod-after' && fs.existsSync(process.env.STUB_DIR + '/gate_fail')) { console.log('FAIL  [stub] a post-deploy gate failed (injected)'); process.exit(1) }
console.log('stub verify ok ' + g('--label'))
JS
  for f in functions/api/otp/send.js functions/api/otp/verify.js functions/api/otp/config.js functions/lib/otp-core.js functions/api/admin/sms-balance.js functions/lib/admin-auth.js; do echo "// stub" > "$R/$f"; done
  echo '[]' > "$R/public/search-index.json"; echo 'export const x = 1' > "$R/src/app.js"
  printf 'VITE_SUPABASE_URL=https://eltmcznjcqiahqhjvpjg.supabase.co\nVITE_SUPABASE_ANON_KEY=fake-anon-key-for-rehearsal\n' > "$R/.env.production"
  printf 'deployment_id=%s\n' "$OLD_ID" > "$R/docs/review/batch22/evidence/prod-ship/prod-deployment-after.txt"
  ( cd "$R" && "$REAL_GIT" init -q -b release-32 && "$REAL_GIT" config core.autocrlf false && "$REAL_GIT" config user.email r@example.invalid && "$REAL_GIT" config user.name rehearsal \
    && "$REAL_GIT" add -A && "$REAL_GIT" commit -q -m "rehearsal repo" && "$REAL_GIT" remote add origin "$O" \
    && "$REAL_GIT" push -q origin release-32:main && "$REAL_GIT" push -q origin release-32 && echo "export const n=1" > src/new.js && "$REAL_GIT" add -A && "$REAL_GIT" commit -q -m new && "$REAL_GIT" push -q origin release-32 && "$REAL_GIT" fetch -q origin && "$REAL_GIT" checkout -q --detach )
}
run_in() { # run a command inside the case's repo with the stub PATH; prints output and the exit code
  ( cd "$R" && env PATH="$B:$PATH" STUB_DIR="$S" STUB_REPO="$R" STUB_REAL_DIST="$REAL_DIST" STUB_REAL_GIT="$REAL_GIT" HOME="$T/home" CLOUDFLARE_API_TOKEN=fake-token-not-real \
      bash "$@" 2>&1 )
}
CODE=0; OUTTXT=""
run_case() { # name, args...   (output kept in $OUTTXT, exit code in $CODE; both written to the evidence file)
  local name="$1"; shift
  log ""; log "=================================================================="; log "CASE $name"; log "\$ bash $*"; log "------------------------------------------------------------------"
  OUTTXT="$(run_in "$@")"; CODE=$?; export OUTTXT
  printf '%s\n' "$OUTTXT" >> "$OUT"
  log "------------------------------------------------------------------"; log "exit code: $CODE"
}
has()      { grep -qF -- "$1" <<<"$OUTTXT"; }
nofile()   { [ ! -s "$S/$1" ]; }
filehas()  { grep -qF -- "$2" "$S/$1" 2>/dev/null; }
nothing_changed() { [ ! -s "$S/build.log" ] && [ ! -s "$S/deploys.log" ] && [ ! -s "$S/rollback.log" ] && grep -q "$OLD_ID" "$S/live_id"; }
touched_nothing() { [ ! -s "$S/deploys.log" ] && [ ! -s "$S/rollback.log" ] && grep -q "$OLD_ID" "$S/live_id"; }
# a crafted snapshot of the live site: the page sizes of the REAL dist divided by a ratio, so the new build is exactly that fraction of "live"
craft_snapshot() { # $1 = ratio for /msp ; writes $S/snapshot.json
  node -e "
const fs=require('fs');const D=process.argv[1],r=Number(process.argv[2]);
const sz=(f)=>fs.statSync(D+'/'+f).size;
const pages={'/':{bytes:Math.round(sz('index.html')/0.93),faq:false,status:200},'/msp':{bytes:Math.round(sz('msp/index.html')/r),faq:true,status:200},'/browse':{bytes:Math.round(sz('index.html')/0.93),faq:false,status:200}};
fs.writeFileSync(process.argv[3],JSON.stringify({base:'stub',pages}))" "$REAL_DIST" "$1" "$S/snapshot.json"
}


main_at() { "$REAL_GIT" -C "$O" rev-parse main; }
rel_at() { "$REAL_GIT" -C "$O" rev-parse release-32; }
setup_case; run_case "1 happy path" scripts/ship-prod-33.sh
assert "ships" has "SHIP OK"; assert "main now holds the release" [ "$(main_at)" = "$(rel_at)" ]; assert "deployed once" filehas deploys.log DEPLOY; assert "no rollback" nofile rollback.log
assert "new page checks" has "PASS  [33_delete]"; assert "privacy" has "PASS  [33_privacy]"; assert "about" has "PASS  [33_about]"
setup_case; M0=$(main_at); run_case "2 dry run" scripts/ship-prod-33.sh --dry-run
assert "dry run ok" has "DRY RUN OK"; assert "nothing pushed" [ "$(main_at)" = "$M0" ]; assert "nothing deployed" nofile deploys.log
setup_case; M0=$(main_at); touch "$S/build_fail"; run_case "3 build fails" scripts/ship-prod-33.sh
assert "stops" [ $CODE = 1 ]; assert "nothing pushed" [ "$(main_at)" = "$M0" ]; assert "nothing deployed" nofile deploys.log
setup_case; touch "$S/gate_fail"; run_case "4 check after the deploy fails" scripts/ship-prod-33.sh
assert "rolled back" filehas rollback.log "POST rollback to $OLD_ID"; assert "old site live" filehas live_id "$OLD_ID"; assert "says so" has "the new version was NOT kept"
setup_case; touch "$S/main_unchanged"; run_case "5 new site never appears" scripts/ship-prod-33.sh
assert "rolled back" filehas rollback.log "POST rollback to $OLD_ID"
setup_case; touch "$S/deploy_fail"; run_case "6 upload fails" scripts/ship-prod-33.sh
assert "old site live" filehas live_id "$OLD_ID"; assert "exit 1" [ $CODE = 1 ]
setup_case; touch "$S/push_fail"; run_case "7 cannot publish the code" scripts/ship-prod-33.sh
assert "nothing deployed" nofile deploys.log; assert "exit 1" [ $CODE = 1 ]
setup_case; touch "$S/b22_missing"; run_case "8 live site is older than expected" scripts/ship-prod-33.sh
assert "stops before building" nothing_changed
setup_case realsize
node -e "
const fs=require('fs');const D='$REAL_DIST';const sz=f=>fs.statSync(D+'/'+f).size;
fs.writeFileSync('$S/snapshot.json',JSON.stringify({pages:{'/privacy':{bytes:36612,faq:false},'/about':{bytes:41002,faq:false},'/terms':{bytes:48508,faq:false},'/':{bytes:Math.round(sz('index.html')/0.99),faq:false}}}))"
run_case "9 real page-size check with the live sizes" scripts/ship-prod-33.sh
assert "sizes accepted" has "SHIP OK"
log ""; log "PASSED $PASSES FAILED $FAILS"; exit $FAILS
