#!/usr/bin/env bash
# Website release 32w - the App 0.1.4 code: search box with mic first on Home and Browse (phones), voice search opens the results once when the person stops speaking, new mic/stop/search icons,
# privacy page 'Microphone and voice search' (app: the phone's own voice service; website: the browser's service or a short recording through our server to Google Gemini), privacy date, one line on How to use.
# No database step, no server-function change. A copy of ship-prod-34.sh with the same gates (Batch 34 must be live first).
# Run by scripts/release-web-32w.sh inside its own folder (detached HEAD). The code goes to main ONLY after the build and every check passed, just before the deploy.
#   bash scripts/ship-prod-32w.sh --dry-run    # every read-only gate + the production build and checks; deploys and pushes nothing
#   bash scripts/ship-prod-32w.sh              # the real release; a failed check after the deploy rolls the site back by itself
# NEVER writes to a database and never changes the OTP / session switches. No database step.
set -uo pipefail

PROJECT="kissansahyog-prod"
SITE="https://kissansahyog.com"
BRANCH="release-32"   # HEAD must be exactly origin/release-32 and must contain origin/main
# MIN_ROUTES = the last shipped prerender baseline (19: 278 routes = 270 + the eight /pashupalan pages; 19-B added /pashupalan/pashupalan-se-kamai). It is a floor, not an exact count:
# each batch that adds routes MUST raise it. The rule itself lives in scripts/lib/prerender-rule.sh.
MIN_ROUTES=279   # 33: + /delete-account
ID_11A_FALLBACK=""
CLOSE_11A="docs/review/batch11a/CLOSE_REPORT.md" # row "| New production deployment | `<id>` |"
PROD_REF="eltmcznjcqiahqhjvpjg"
STAGING_REF="wzxtqbqlahyahsnoqqva"
PROD_IMG_HOST="https://${PROD_REF}.supabase.co"
ACCOUNT_ID="${CF_ACCOUNT_ID:-9ad1ef464c60a7db797b4bb097d545e5}"
API="https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/pages/projects/${PROJECT}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# 32w: the privacy date that this release carries (English form) is read from the code, so the page checks always match what was committed
EXPECT_DATE_EN="$(grep -o 'Updated: [0-9]\{1,2\} [A-Za-z]* [0-9]\{4\}' "$ROOT/src/lib/i18n/legal.js" | head -1 | sed 's/^Updated: //')"
[ -n "$EXPECT_DATE_EN" ] || { echo "SHIP STOPPED BEFORE ANY CHANGE TO PRODUCTION: cannot read the privacy date (PRIVACY_UPDATED) from src/lib/i18n/legal.js"; exit 1; }
. "$ROOT/scripts/lib/prerender-rule.sh"
B10="$ROOT/docs/review/batch32w/evidence"
EV="$B10/prod-ship"
NIGHT_SNAP="$B10/prod-before.json"           # read-only snapshot of the live deployment this ship replaces
NIGHT_META="$B10/prod-before.deployment.txt" # which deployment that snapshot describes
STAMP="$(date +%Y%m%d-%H%M%S)"
# Modified tracked files that may stay dirty: build output rewritten by every build and review
# documents (docs/ is not part of dist). Anything else dirty -> STOP.
ALLOW_DIRTY='^(public/search-index\.json|docs/review/.*)$'
MORNING_MARKER='morning-post-admin'   # 16B: the admin page (AdminMorning chunk)
VOICE_MARKER='morning-share-video'    # 17E: the NEW main "share card + voice" button (only in the NEW AdminMorning chunk)
SHAREV_MARKER='morning-share-voice'   # 17D (kept as a backup in 17E): the "voice only" button
CARDMSG_MARKER='morning-share-card-msg' # 17D (kept as a backup in 17E): the "card + message only" button
VIDEONONE_MARKER='morning-video-none' # 17E: the plain "no video yet" line
STRIP_MARKER='pwa-install-strip'      # 17F: the homepage install strip (Homepage chunk)
INSTALL_ROUTE='/install'              # 17F: the new page (prerendered, in the sitemap)
QR_FILE='dist/images/install-qr.svg'  # 17F: the QR
PASHU_ROUTES=(/pashupalan /pashupalan/desi-gay-anudan /pashupalan/kamdhenu-yojana /pashupalan/gaushala-anudan /pashupalan/pashu-kisan-credit-card /pashupalan/kendriya-yojanayen /pashupalan/desi-nasle /pashupalan/pashupalan-se-kamai)  # 19 + 19-B: the new pages
OLDSHARE_MARKER='morning-share-all'   # 17A: the old combined button - must stay GONE from every chunk in 17E
LINK_MARKER='admin-morning-link'      # 17B (regression): the admin console link to /admin/morning (admin shell chunk)
WX_MARKER='mausam-rain-banner'        # 17B (regression): the /mausam rain banner that reads the one rain verdict (Mausam chunk)
MORNING_ROUTE='/admin/morning'        # 16B: must NOT be in any sitemap, in public/search-index.json or prerendered
MKT_MARKER='दमोह मंडी'            # 12B: Hindi label of every mandi (strings chunk)
HIST_MARKER='mandi_monthly_history'   # 15A: the history read (Msp chunk)
AVG_TESTID='msp-avg5-body'               # 15A: the 5-year-average block (Msp chunk)
NOTE_MARKER='अनुमान नहीं'                 # 15A: the "not a forecast" sentence (strings chunk, Hindi)
ANN_MARKER='get_active_announcements'   # 14A: the home announcement cards (Homepage chunk)
ANN_TESTID='announcement-card'           # 14A: the card component
ADMIN_MARKER='admin_get_security_status' # 14A: the security panel (Security tab chunk)
SHELL_MARKER='panel-search'              # 14A: the admin shell (panel search box)
LOGAPI_MARKER='admin_log_console_action' # 14A: the console action log wrapper (adminApi)
TICKER_MARKER='--ticker-duration'  # 12B: measured scroll duration (CSS + Homepage chunk)
FOOT_NEW_EN=' · India'                  # 13A: footer line (strings chunk, English)
FOOT_NEW_HI='</a> · भारत'               # 13A: footer line in the prerendered HTML (Hindi default)
FOOT_OLD_EN='· Madhya Pradesh, India'    # 13A: must be gone from the footer string
FOOT_OLD_HI='मध्यप्रदेश, भारत'            # 13A: must be gone from the prerendered footer
BROWSE_MARKERS=('browse-sections' 'section-empty-' 'popular-section' 'etag-block' 'applied-chips')  # 13A: Browse chunk
ROUTES_10F=(/ /signup /browse /guide /msp /post /guide/post /mausam)
# Bundle markers. 10C: nav Guide pill on /, lazy guide chunks holding the guide code. 10E: the phone-only
# sign-up RPC name inside the built JS (authService). 10F: the static hero (and NOT the removed 10D live
# hero / field band / facts row / LiveStage chunk), the one demo button, both big buttons (Hindi text, the
# prerender language), and the /msp last-price badge class in the prerendered /msp and in a JS chunk.
GUIDE_MARKER='ksg-'
HOME_MARKER='nav-guide'
SIGNUP_MARKER='app_register_phone'
MITRA_OFFER_MARKER='mitra-select'      # 22: the dropdown on the LAST step of the offer form (the Post chunk) - and NOT in the sign-up chunk
MITRA_CHOICE_RPC='my_mitra_choice_open'   # 22: may the offer form show the dropdown (first offer only)
MITRA_SAVE_RPC='set_my_mitra_on_offer'    # 22: saves the Mitra with the first offer (Post chunk)
MITRA_STMT_RPC='admin_mitra_statement'    # 22D: the Statement call
MITRA_STMT_UI='mitra-statement'           # 22D: the Statement button on a Mitra card (People tab chunk)
MITRA_ADS_RPC='admin_list_mitra_ads'      # 22: a Mitra's ads
MITRA_ADFIELD='ann-mitra-field'           # 22: the Kissan Mitra pick in the announcement form (Content tab chunk)
SIGNUP_FORBIDDEN=('mitra-select' 'mitra-field' 'mitra_offer_label' 'list_active_mitras')   # 22: the sign-up page must no longer hold ANY Mitra dropdown text
DB_FUNCS=(my_mitra_choice_open set_my_mitra_on_offer admin_mitra_statement admin_list_mitra_ads admin_kvk_list morning_kvk_answers admin_grant_admin app_register_email)   # 0076 + 0077 + 0079 (KVK) + 0080 (e-mail admins), checked read-only before the build and again after the deploy
ZERO_ID='00000000-0000-0000-0000-000000000000'
B22_DEFAULT_ID='3c7be25f-78e5-4059-ba5e-0d04d5611e26'   # the Batch 22 production deployment (live now; the rollback target)
B22_MARKERS=(my_mitra_choice_open set_my_mitra_on_offer admin_mitra_statement mitra-statement signup-email-form us-make-admin request_weather_cell admin_list_followups renew_my_listing cat-toggle)   # 23: how the live site proves Batch 22 is live (no git tag exists)
STALE_FORBIDDEN=('कल का भाव' 'पिछला भाव' 'ks-date-badge')   # 23: none of these may be in the static HTML of /, /msp, /msp/chana (nor, for the first two, in ANY page)
LABELS23=('आज का भाव देखें' 'आज का भाव' 'mandi_view_today' 'mandi_price_today' "See today's price" "Today's price" "Yesterday's price" 'Previous price' 'कल का भाव' 'पिछला भाव')   # 23: the strings chunk
PRICE_MAX_AGE_DAYS=3   # 23: newest price_date must be within this many days of today (IST)
KVK_UI_MARKER='kvk-intro'             # 29: the admin KVK questions panel (KvkTab chunk)
KVK_API_MARKER='admin_kvk_answer'     # 29: the answer call (adminApi code)
SIGNUPEMAIL_UI_MARKER='signup-email-form'   # 30: the e-mail registration page (SignupEmail chunk)
GRANT_API_MARKER='admin_grant_admin'        # 30: the Make admin call (adminApi code)
GRANT_UI_MARKER='us-make-admin'             # 30: the Make admin button (People tab chunk)
MITRA_PANEL_MARKER='mitra-reminder'   # 20 (kept): the admin Kissan Mitra panel (People tab chunk)
HERO_MARKERS=('data-testid="home-hero"' 'data-testid="home-hero-demo"' 'मुझे कुछ चाहिए' 'मेरे पास कुछ है')
REMOVED_MARKERS=('data-testid="home-live"' 'data-testid="home-field"' 'data-testid="home-band"' 'data-testid="home-facts"')
BADGE_MARKER='ks-date-badge'
LISTING_MARKER='delete_my_listing'   # 10G: the seller delete / disable code
OTP_MARKER='app_login_otp'           # 11A: the OTP sign-in code (authService)
WA_URL='https://whatsapp.com/channel/0029VbDtjiJBqbr1a2Nv1F3I'   # 12A: the channel link
WA_REL='rel="noopener noreferrer"'
# Compare-gate limits for this ship (23). / and /browse (served the homepage html): the price strip is now a neutral placeholder, so the page is a little smaller;
# 0.70 is kept as in 22. /msp: the static page no longer carries the all-crops table, the latest price and the per-crop price table (measured against the real
# Batch 22 snapshot: 0.774), so its lower limit is 0.60 (the verifier accepts 0.5 to 0.85); the growth limit for /msp is back to the default (1.15).
HOME_GROWTH='root=1.40,browse=1.40,privacy=1.45,about=1.35'   # 33: the new privacy text (about +18 %) and the About section (about +7 %); 32w: privacy +1 sentence (small), the home search box moves up (page gets a little smaller)
HOME_SHRINK='root=0.70,browse=0.70,msp=0.60'

DRY=0; EXPECT_ARG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --expect-live) shift; EXPECT_ARG="${1:-}"; [ -n "$EXPECT_ARG" ] || { echo "--expect-live needs the long deployment id"; exit 2; } ;;
    --expect-live=*) EXPECT_ARG="${1#--expect-live=}" ;;
    -h|--help) sed -n 2,37p "$0"; exit 0 ;;
    *) echo "unknown argument: $1"; exit 2 ;;
  esac
  shift
done
[ -z "$EXPECT_ARG" ] || [[ "$EXPECT_ARG" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]] || { echo "--expect-live '$EXPECT_ARG' is not a full deployment id (use the long id)"; exit 2; }

say()  { printf '%s\n' "$*"; }
loud() { printf '\n##################################################################\n%s\n##################################################################\n' "$*"; }
stop() { loud "SHIP STOPPED BEFORE ANY CHANGE TO PRODUCTION: $*"; exit 1; }
PENDING=()   # dry run only: things a real run would stop on, which are expected to be done later
pending() { if [ "$DRY" = 1 ]; then say "WARNING (pending — a real run would STOP here): $*"; PENDING+=("$*"); else stop "$*"; fi; }
cd "$ROOT" || exit 1
[ "$DRY" = 1 ] && say "*** DRY RUN — builds the site here (production build into dist/) and reads production; nothing is deployed, rolled back or written to any database (only local files: the read-only snapshot, the build) ***"

# ---------------------------------------------------------------- G. Batch 22 must be live (no tag exists: it is proved by reading the LIVE site)
# live_b22_markers: walks the live JS chunks, starting with the live main chunk, and looks for every Batch 22 marker. It fetches likely chunks first
# (names with Post / Mitra / People / Admin), stops as soon as all markers are found, and never fetches more than 400 files. Read-only GETs.
live_b22_markers() { # $1 = main chunk path (/assets/index-xxxx.js). Sets LIVE_B22_MISSING and LIVE_B22_FETCHED; returns 0 only if every marker was found
  local body code ref cur m n=0 seen=" " q_pri=() q_rest=() left=("${B22_MARKERS[@]}") nleft=()
  q_pri=("${1#/}")
  while [ "$n" -lt 400 ] && [ $((${#q_pri[@]} + ${#q_rest[@]})) -gt 0 ]; do
    if [ ${#q_pri[@]} -gt 0 ]; then cur="${q_pri[0]}"; q_pri=("${q_pri[@]:1}"); else cur="${q_rest[0]}"; q_rest=("${q_rest[@]:1}"); fi
    case "$seen" in *" $cur "*) continue ;; esac
    seen="$seen$cur "; n=$((n + 1))
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE/$cur")"; code="${body##*$'\n'}"; body="${body%$'\n'*}"
    [ "$code" = "200" ] || continue
    nleft=()
    for m in "${left[@]}"; do if grep -q -- "$m" <<<"$body"; then say "  live chunk /$cur holds $m"; else nleft+=("$m"); fi; done
    left=("${nleft[@]}")
    [ ${#left[@]} -eq 0 ] && break
    while IFS= read -r ref; do
      case "$seen" in *" $ref "*) continue ;; esac
      if [[ "$ref" =~ (Post|[Mm]itra|People|Admin) ]]; then q_pri+=("$ref"); else q_rest+=("$ref"); fi
    done < <(grep -o 'assets/[A-Za-z0-9_.-]*\.js' <<<"$body" | sort -u)
  done
  LIVE_B22_MISSING="${left[*]:-}"; LIVE_B22_FETCHED="$n"
  [ ${#left[@]} -eq 0 ]
}
say "== G. first gate: Batch 22 is the live version (no tag: $SITE/guide -> 200 and the live JS holds ${B22_MARKERS[*]})"
GATE_OK=1
GUIDE_CODE="$(timeout 60 curl -sL --max-redirs 5 -o /dev/null -w '%{http_code}' "$SITE/guide?ks_ship=$STAMP-gate")"
say "+ curl -sL $SITE/guide -> $GUIDE_CODE"
[ "$GUIDE_CODE" = "200" ] || { GATE_OK=0; say "  $SITE/guide does not answer 200"; }
LIVE0_MAIN="$(timeout 60 curl -sL --max-redirs 5 "$SITE/?ks_ship=$STAMP-gate" | grep -o '/assets/index-[A-Za-z0-9_-]*\.js' | head -1)"
say "+ GET $SITE/ -> live main chunk ${LIVE0_MAIN:-<not found>}; then the live chunks, looking for: ${B22_MARKERS[*]}"
if [ -z "$LIVE0_MAIN" ]; then
  GATE_OK=0; say "  could not read the live main chunk name from $SITE/"
elif live_b22_markers "$LIVE0_MAIN"; then
  say "  all markers are in the live chunks (looked at $LIVE_B22_FETCHED file(s))"
else
  GATE_OK=0; say "  NOT found in the live chunks (looked at $LIVE_B22_FETCHED file(s)): $LIVE_B22_MISSING"
fi
if [ "$GATE_OK" = 1 ]; then
  say "  = satisfied: Batch 22 is live ($SITE/guide answers 200 and its code holds the Batch 22 markers)"
else
  pending "Batch 22 must be the live version first ($SITE/guide must answer 200 and the live chunks must hold ${B22_MARKERS[*]})"
fi

# ---------------------------------------------------------------- 0. preconditions (read-only)
say "== 0. preconditions"
DIRTY="$(git status --porcelain --untracked-files=no | sed 's/^...//' | grep -Ev "$ALLOW_DIRTY" || true)"
say "+ git status --porcelain --untracked-files=no  (only build output public/search-index.json and review documents docs/review/** may differ; nothing else)"
[ -z "$DIRTY" ] || pending "modified tracked files would change what ships (commit them or discard them first):
$DIRTY"
say "+ git fetch origin"
timeout 120 git fetch origin >/dev/null 2>&1 || stop "git fetch origin failed (no network?): cannot prove that HEAD is what was pushed"
HEAD_SHA="$(git rev-parse HEAD)"
ORIGIN_MAIN="$(git rev-parse --verify -q origin/main || true)"
ORIGIN_REL="$(git rev-parse --verify -q "origin/$BRANCH" || true)"
say "+ HEAD $HEAD_SHA, origin/$BRANCH ${ORIGIN_REL:-<missing>}, origin/main ${ORIGIN_MAIN:-<missing>}"
[ -n "$ORIGIN_MAIN" ] && [ -n "$ORIGIN_REL" ] || stop "origin/main or origin/$BRANCH not found after the fetch"
[ "$HEAD_SHA" = "$ORIGIN_REL" ] || stop "this folder is not at the newest version of $BRANCH"
git merge-base --is-ancestor origin/main HEAD || stop "origin/main has newer code that is not in this release"
[ -f .env.production ] || stop ".env.production missing (the prod build needs it)"
for f in functions/api/otp/send.js functions/api/otp/verify.js functions/api/otp/config.js functions/lib/otp-core.js scripts/batch11a/prod-probes.mjs; do
  [ -f "$f" ] || stop "$f missing — the OTP Pages Functions would not be deployed (wrong checkout?)"
done
command -v node >/dev/null && command -v npx >/dev/null && command -v curl >/dev/null || stop "node / npx / curl not found"

# ---------------------------------------------------------------- D12. the auth switches (read-only, public route)
# Production runs with otp_required = true and session_enforced = false on purpose. Read them BEFORE building;
# a different state means someone changed a switch since Batch 17E was prepared: STOP and change nothing.
say "== D12. read-only: GET $SITE/api/otp/config answers JSON; record the switches (must be otp_required=true, session_enforced=false)"
say "+ curl -s $SITE/api/otp/config"
CFG0="$(timeout 60 curl -s -H 'Accept: application/json' "$SITE/api/otp/config?ks_ship=$STAMP-pre" 2>/dev/null)"
OTP0="$(printf '%s' "$CFG0" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log(typeof j.otp_required==='boolean'&&typeof j.session_enforced==='boolean'?'otp_required='+j.otp_required+' session_enforced='+j.session_enforced:'')}catch(e){console.log('')}})")"
say "  switches before the deploy: ${OTP0:-NOT READABLE}"
if [ "$OTP0" = "otp_required=true session_enforced=false" ]; then
  say "  = as expected (OTP ON, session enforcement OFF); the ship never changes them"
elif [ -z "$OTP0" ]; then
  stop "GET $SITE/api/otp/config did not answer JSON with both switches (answer: ${CFG0:0:120}). Nothing was changed."
else
  stop "the switches are not what Batch 17E expects (got: $OTP0; expected otp_required=true session_enforced=false). Someone changed a switch. Nothing was changed; ask the builder before shipping."
fi

# ---------------------------------------------------------------- P. production API address and anonymous key (read from .env.production; the key is never printed)
# Used by the read-only probe P below and the gate probes in step 6. This ship has no database WRITE step.
PROD_URL="https://${PROD_REF}.supabase.co"
PROD_ANON="$(grep -E '^VITE_SUPABASE_ANON_KEY=' .env.production | head -1 | cut -d= -f2- | tr -d '
\"[:space:]')"
[ -n "$PROD_ANON" ] || stop ".env.production has no VITE_SUPABASE_ANON_KEY (nothing changed)"

# ---------------------------------------------------------------- DB. the Batch 22 functions (0076 + 0077) must still be on production (read-only; Batch 23 has no migration)
# See the header: one anonymous PostgREST call per function, all-zero actor, no session; only "function not found" (404 PGRST202) is a refusal.
check_db_gate() { # prints PASS/FAIL lines; returns 1 if any function is missing or the answer is unclear
  local fn json resp code body bad=0
  for fn in "${DB_FUNCS[@]}"; do
    case "$fn" in
      set_my_mitra_on_offer) json="{\"p_actor_id\":\"$ZERO_ID\",\"p_mitra_id\":null,\"p_listing_id\":\"$ZERO_ID\"}" ;;  # NULL Mitra: returns {status:none} first, writes nothing
      admin_kvk_list) json="{\"p_actor\":\"$ZERO_ID\"}" ;;   # 29: an unknown admin is refused by require_admin_session before anything runs; nothing is written
      morning_kvk_answers) json='{}' ;;   # 29: a plain read of the answered, still-valid rows (no admin id, no phone in it)
      admin_grant_admin) json="{\"p_actor\":\"$ZERO_ID\",\"p_user_id\":\"$ZERO_ID\",\"p_role\":\"editor\"}" ;;   # 30: an unknown actor is refused (not_admin) before anything is read or written
      app_register_email) json="{\"p_full_name\":\"x\",\"p_village_town\":null,\"p_latitude\":null,\"p_longitude\":null,\"p_language\":\"hi\",\"p_disclaimer_accepted\":false,\"p_show_details\":true}" ;;   # 30: no signed-in user -> not_authorized; writes nothing
      admin_mitra_statement|admin_list_mitra_ads) json="{\"p_actor\":\"$ZERO_ID\",\"p_mitra_id\":\"$ZERO_ID\"}" ;;
      *) json="{\"p_actor_id\":\"$ZERO_ID\"}" ;;
    esac
    resp="$(timeout 60 curl -sS -w '\n%{http_code}' -X POST -H 'content-type: application/json' -H "apikey: $PROD_ANON" -H "Authorization: Bearer $PROD_ANON" -d "$json" "$PROD_URL/rest/v1/rpc/$fn" 2>/dev/null)"
    code="${resp##*$'\n'}"; body="${resp%$'\n'*}"
    if [ "$code" = "404" ] && grep -q 'PGRST202' <<<"$body"; then
      say "FAIL  [db] $fn does NOT exist on production (HTTP 404 PGRST202): it is part of Batch 22 (0076 / 0077), Batch 29 (0079) or Batch 30 (0080), which must be on production first"; bad=1
    elif [[ "$code" =~ ^(200|204|400|401|403|409|422)$ ]] && ! grep -q 'PGRST202' <<<"$body"; then
      say "PASS  [db] $fn exists on production (answered HTTP $code)"
    else
      say "FAIL  [db] $fn: unclear answer (HTTP ${code:-none}); cannot prove the Batch 22 functions are there"; bad=1
    fi
  done
  return $bad
}
say "== DB. the Batch 22 + Batch 29 (KVK, 0079) + Batch 30 (e-mail admins, 0080) database functions are on production (read-only, cannot write; see the header)."
say "+ POST $PROD_URL/rest/v1/rpc/{${DB_FUNCS[*]}}  (anon key not shown; all-zero actor; no session)"
check_db_gate || pending "the Batch 22 database functions are not all on production: this ship has no database step: for the Batch 30 functions paste supabase/migrations/0080_admin_by_email.sql in the production SQL editor first (after the check in docs/review/batch30/SHIP.md). Nothing was built or deployed."

# ---------------------------------------------------------------- PRICE. production price data is readable and current (read-only, one anonymous SELECT)
check_price_data() { # returns 0 when the newest price_date is within PRICE_MAX_AGE_DAYS of today in India (IST)
  local resp code body newest age
  resp="$(timeout 60 curl -sS -w '\n%{http_code}' -H "apikey: $PROD_ANON" -H "Authorization: Bearer $PROD_ANON" "$PROD_URL/rest/v1/mandi_prices?select=price_date&order=price_date.desc&limit=1" 2>/dev/null)"
  code="${resp##*$'\n'}"; body="${resp%$'\n'*}"
  newest="$(printf '%s' "$body" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);const d=Array.isArray(j)&&j[0]&&j[0].price_date;console.log(/^\d{4}-\d\d-\d\d$/.test(d)?d:'')}catch(e){console.log('')}})")"
  if [ "$code" != "200" ] || [ -z "$newest" ]; then say "FAIL  [price_data] the price table is not readable (HTTP ${code:-none}, answer: ${body:0:80})"; return 1; fi
  age="$(node -e "const t=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());console.log(Math.round((Date.parse(t)-Date.parse(process.argv[1]))/864e5))" "$newest")"
  if [ -z "$age" ]; then say "FAIL  [price_data] could not work out the age of $newest"; return 1; fi
  if [ "$age" -le "$PRICE_MAX_AGE_DAYS" ]; then say "PASS  [price_data] newest price_date on production is $newest ($age day(s) before today in India; limit $PRICE_MAX_AGE_DAYS)"; return 0; fi
  say "FAIL  [price_data] newest price_date on production is $newest, $age days before today in India (limit $PRICE_MAX_AGE_DAYS): the daily price refresh has stopped"; return 1
}
say "== PRICE. production price data is readable and current (read-only: one anonymous GET of the price table, newest price_date, limit 1; anon key not shown)"
say "+ GET $PROD_URL/rest/v1/mandi_prices?select=price_date&order=price_date.desc&limit=1"
check_price_data || pending "the production price data is not current (newest price_date older than $PRICE_MAX_AGE_DAYS days) or not readable: the new strip reads it live. Fix the daily refresh first. Nothing was built or deployed."

say "+ timeout 120 npx wrangler pages deployment list --project-name $PROJECT   (read-only)"
LIST="$(timeout 120 npx wrangler pages deployment list --project-name "$PROJECT" 2>&1)" || stop "wrangler cannot list deployments (run: npx wrangler login)"

wrangler_cfg() {
  for f in "${APPDATA:-}/xdg.config/.wrangler/config/default.toml" "${XDG_CONFIG_HOME:-$HOME/.config}/.wrangler/config/default.toml" "$HOME/.wrangler/config/default.toml" "$HOME/Library/Preferences/.wrangler/config/default.toml"; do
    [ -f "$f" ] && { printf '%s' "$f"; return 0; }
  done
  return 1
}
get_token() {
  if [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then printf '%s' "$CLOUDFLARE_API_TOKEN"; return 0; fi
  local cfg; cfg="$(wrangler_cfg)" || return 1
  grep -o '^oauth_token = "[^"]*"' "$cfg" | head -1 | sed 's/^oauth_token = "//; s/"$//'
}
TOKEN="$(get_token)"; [ -n "$TOKEN" ] || stop "no Cloudflare token for the rollback API (set CLOUDFLARE_API_TOKEN or run: npx wrangler login)"
api() { local m="$1" p="$2"; shift 2; timeout 120 curl -sS -X "$m" -H "Authorization: Bearer $TOKEN" "$API$p" "$@"; }
jget() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);const f=new Function('j','return '+process.argv[1]);const v=f(j);console.log(v===undefined||v===null?'':typeof v==='object'?JSON.stringify(v):v)}catch(e){console.log('')}})" "$1"; }

# ---------------------------------------------------------------- 1. record the live deployment
say "== 1. record the live production deployment (read-only)"
say "+ GET $API   (Authorization: Bearer <token, not shown>)"
PROJ="$(api GET "")"
[ "$(printf '%s' "$PROJ" | jget 'j.success')" = "true" ] || stop "Cloudflare API refused the project read — the automatic rollback would not work: $(printf '%s' "$PROJ" | jget 'j.errors')"
BEFORE_ID="$(printf '%s' "$PROJ" | jget 'j.result.canonical_deployment.id')"
BEFORE_SRC="$(printf '%s' "$PROJ" | jget '(j.result.canonical_deployment.deployment_trigger.metadata.commit_hash||"").slice(0,7)')"
[[ "$BEFORE_ID" =~ ^[0-9a-f-]{36}$ ]] || stop "could not read the live deployment id"
grep -q "$BEFORE_ID" <<<"$LIST" || stop "API live id $BEFORE_ID is not in the wrangler deployment list"
BEFORE_MAIN="$(timeout 60 curl -s "$SITE/?ks_ship=$STAMP" | grep -o '/assets/index-[A-Za-z0-9_-]*\.js' | head -1)"
say "live now: deployment $BEFORE_ID (source $BEFORE_SRC), main chunk $BEFORE_MAIN"
LIVE_IS="the version live now (gate G proved it is Batch 34 or newer)"
[ -z "$EXPECT_ARG" ] || [ "$BEFORE_ID" = "$EXPECT_ARG" ] || stop "the live deployment is $BEFORE_ID, not the given $EXPECT_ARG"
[ "$BEFORE_MAIN" = "$LIVE0_MAIN" ] || stop "the live site changed while this script was running"
if [ "$DRY" = 0 ]; then
  mkdir -p "$EV"
  { echo "deployment_id=$BEFORE_ID"; echo "source=$BEFORE_SRC"; echo "main_chunk=$BEFORE_MAIN"; echo "live_is=${LIVE_IS:-unexpected}"; echo "recorded_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"; echo "shipping=$HEAD_SHA"; } > "$EV/prod-deployment-before.txt"
  printf '%s\n' "$LIST" > "$EV/prod-deployments-before-ship.txt"
else
  say "+ (would write) $EV/prod-deployment-before.txt  deployment_id=$BEFORE_ID"
fi

# ---------------------------------------------------------------- 2. live prod vs snapshot
say "== 2. read-only snapshot of the live deployment: $NIGHT_SNAP"
SNAP_FOR="$( [ -s "$NIGHT_META" ] && grep -o '^deployment_id=[0-9a-f-]*' "$NIGHT_META" | head -1 | cut -d= -f2 )"
CMD2a=(timeout 600 node scripts/verify-batch9-live.mjs --base "$SITE" --out "$B10/prod-snapshot" --label prod-before-32w --checks snapshot --snapshot "$NIGHT_SNAP")
if [ -s "$NIGHT_SNAP" ] && [ "$SNAP_FOR" = "$BEFORE_ID" ]; then
  say "  snapshot present, taken of $BEFORE_ID (the live deployment) — reused"
else
  if [ -s "$NIGHT_SNAP" ]; then say "  snapshot present but taken of '${SNAP_FOR:-unknown}', not of the live $BEFORE_ID — taking a new one (read-only GETs)"
  else say "  snapshot missing — taking it now (read-only GETs; writes only the local file)"; fi
  say "+ ${CMD2a[*]}"
  mkdir -p "$B10"
  "${CMD2a[@]}" || stop "the read-only snapshot of live prod failed — see $B10/prod-snapshot/"
  { echo "deployment_id=$BEFORE_ID"; echo "source=$BEFORE_SRC"; echo "main_chunk=$BEFORE_MAIN"; echo "taken_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"; } > "$NIGHT_META"
fi
CMD2=(timeout 900 node scripts/verify-batch9-live.mjs --base "$SITE" --out "$EV/pre" --label prod-pre-ship --checks compare --snapshot "$NIGHT_SNAP")
CMD2b=(timeout 600 node scripts/verify-batch9-live.mjs --base "$SITE" --out "$EV/pre" --label prod-pre-snapshot --checks snapshot --snapshot "$EV/prod-before-ship.json")
say "+ ${CMD2[*]}"
say "+ ${CMD2b[*]}"
if [ "$DRY" = 0 ]; then
  "${CMD2[@]}" || stop "live prod no longer matches $NIGHT_SNAP (someone deployed since it was taken? delete $NIGHT_SNAP and $NIGHT_META to retake it) — see $EV/pre/"
  "${CMD2b[@]}" || stop "fresh snapshot failed — see $EV/pre/"
fi

# ---------------------------------------------------------------- 3. build
say "== 3. build"
say "+ timeout 1500 npm run build:prod   > $EV/build-prod-$STAMP.log"
say "+ node --env-file=.env.production scripts/check-prod-env.mjs --dist   (prod refs only; the two CSP img-src host tokens of _headers allowed)"
say "+ node scripts/check-no-localhost-dist.mjs dist"
say "+ staging ref '$STAGING_REF' nowhere in dist except as the exact CSP img-src host token in dist/_headers"
say "+ dist/_headers Content-Security-Policy img-src contains $PROD_IMG_HOST, and its media-src contains data:   (17B CSP, must be unchanged)"
# dist/_headers lists BOTH Supabase storage hosts in the CSP img-src (DECISIONS 8). Strip exactly those two
# host tokens from the Content-Security-Policy line only; any other mention of the staging ref refuses.
staging_refs_in_dist() {
  local hits
  hits="$(grep -rls "$STAGING_REF" dist 2>/dev/null | grep -v '^dist/_headers$' || true)"
  [ -z "$hits" ] || { say "  staging ref in: $(head -5 <<<"$hits" | tr '\n' ' ')"; return 1; }
  if [ -f dist/_headers ] && sed -E "/^[[:space:]]*[Cc]ontent-[Ss]ecurity-[Pp]olicy:/ s#https://($STAGING_REF|$PROD_REF)\\.supabase\\.co([[:space:];]|\$)#\\2#g" dist/_headers | grep -q "$STAGING_REF"; then
    say "  staging ref in dist/_headers outside the CSP img-src host token"; return 1
  fi
  return 0
}
csp_img_src_has_prod() { # stdin: header text -> 0 if the CSP img-src directive lists the prod storage host
  tr -d '\r' | grep -i '^[[:space:]]*content-security-policy:' | head -1 | tr ';' '\n' | grep -E '^[[:space:]]*img-src[[:space:]]' | grep -qF "$PROD_IMG_HOST"
}
csp_media_src_ok() { # stdin: header text -> 0 if the CSP media-src directive exists and lists data:  (17B: the voice player uses a data: audio URL)
  tr -d '\r' | grep -i '^[[:space:]]*content-security-policy:' | head -1 | tr ';' '\n' | grep -E '^[[:space:]]*media-src[[:space:]]' | grep -qE "[[:space:]]data:([[:space:]]|\$)"
}
mkdir -p "$EV"   # the build log (a dry run builds too: it needs the same log folder)
timeout 1500 npm run build:prod > "$EV/build-prod-$STAMP.log" 2>&1 || stop "npm run build:prod failed — see $EV/build-prod-$STAMP.log (nothing deployed)"
PR_WHY="$(prerender_check "$EV/build-prod-$STAMP.log" "$MIN_ROUTES")" || stop "prerender check failed: $PR_WHY — see the build log"
BAD="$(find dist \( -name '.dev.vars' -o -name '.env*' -o -name '*.apk' -o -name '*.aab' -o -name '*.jks' -o -name '*.keystore' -o -path 'dist/android*' \) | head -5)"
[ -z "$BAD" ] || stop "dist contains files that must never ship: $BAD"
node --env-file=.env.production scripts/check-prod-env.mjs --dist || stop "prod dist guard refused (see above; nothing deployed)"
node scripts/check-no-localhost-dist.mjs dist || stop "dist contains localhost links (see above; nothing deployed)"
staging_refs_in_dist || stop "dist references the STAGING Supabase project (nothing deployed)"
csp_media_src_ok < dist/_headers || stop "dist/_headers CSP has no media-src with data: (the voice on /admin/morning would stay blocked; nothing deployed)"
csp_img_src_has_prod < dist/_headers || stop "dist/_headers CSP img-src does not list $PROD_IMG_HOST (listing photos would be blocked; nothing deployed)"
[ -f dist/_routes.json ] || stop "dist/_routes.json missing (functions would run on every path)"
NEW_MAIN="$( [ -f dist/index.html ] && grep -o '/assets/index-[A-Za-z0-9_-]*\.js' dist/index.html | head -1 )"
say "new main chunk (from dist/index.html): ${NEW_MAIN:-unknown}"
# Without the new main chunk name the "is the new build live?" checks below would pass on anything.
[ -n "$NEW_MAIN" ] || stop "could not read the main chunk name from dist/index.html (nothing deployed)"
# 23: the new build must differ from what is live (else this ship would change nothing, or the build is the old one).
if [ "$NEW_MAIN" = "$BEFORE_MAIN" ]; then stop "the new build has the same main chunk ($NEW_MAIN) as the live site: it is not a new build (nothing deployed)"; fi
# The lazy chunks of this build (bundle markers, checked again after the deploy).
LINK_CHUNKS=(); WX_CHUNKS=(); MORNING_CHUNKS=(); VOICE_CHUNKS=(); SHAREV_CHUNKS=(); OLDSHARE_CHUNKS=(); HIST_CHUNKS=(); AVG_CHUNKS=(); NOTE_CHUNKS=(); BROWSE_CHUNKS=(); STR_CHUNKS=(); ANN_CHUNKS=(); ADMIN_CHUNKS=(); SHELL_CHUNKS=(); LOGAPI_CHUNKS=(); MKT_CHUNKS=(); TICKER_CHUNKS=(); GUIDE_CHUNKS=(); LIVE_CHUNKS=(); SIGNUP_CHUNKS=(); BADGE_CHUNKS=(); LISTING_CHUNKS=(); OTP_CHUNKS=()
OFFER_CHUNKS=(); CHOICE_CHUNKS=(); SAVE_CHUNKS=(); STMT_CHUNKS=(); STMTUI_CHUNKS=(); ADS_CHUNKS=(); ADFIELD_CHUNKS=(); PANEL_CHUNKS=(); KVKUI_CHUNKS=(); KVKAPI_CHUNKS=(); SEUI_CHUNKS=(); GRANTAPI_CHUNKS=(); GRANTUI_CHUNKS=(); SIGNUPPAGE_CHUNKS=(); STR23_CHUNKS=()
if [ -d dist/assets ]; then
  for a in dist/assets/GuideHub-*.js dist/assets/GuideDemoPage-*.js; do [ -f "$a" ] && GUIDE_CHUNKS+=("/${a#dist/}"); done
  while IFS= read -r a; do [ -n "$a" ] && LINK_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$LINK_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && WX_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$WX_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && MORNING_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MORNING_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && VOICE_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$VOICE_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && SHAREV_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$SHAREV_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && STRIP_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$STRIP_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && OLDSHARE_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$OLDSHARE_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && BROWSE_CHUNKS+=("/${a#dist/}"); done < <(grep -l 'browse-sections' dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && STR_CHUNKS+=("/${a#dist/}"); done < <(grep -l 'footer_company_place:{hi' dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && HIST_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$HIST_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && AVG_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$AVG_TESTID" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && NOTE_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$NOTE_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && ANN_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$ANN_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && ADMIN_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$ADMIN_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && SHELL_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$SHELL_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && LOGAPI_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$LOGAPI_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && MKT_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$MKT_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && TICKER_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$TICKER_MARKER" dist/assets/*.css dist/assets/*.js 2>/dev/null | head -4)
  for a in dist/assets/LiveStage-*.js; do [ -f "$a" ] && LIVE_CHUNKS+=("/${a#dist/}"); done
  while IFS= read -r a; do [ -n "$a" ] && SIGNUP_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$SIGNUP_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && BADGE_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$BADGE_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && LISTING_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$LISTING_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && OTP_CHUNKS+=("/${a#dist/}"); done < <(grep -l "$OTP_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && OFFER_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_OFFER_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && CHOICE_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_CHOICE_RPC" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && SAVE_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_SAVE_RPC" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && STMT_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_STMT_RPC" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && STMTUI_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_STMT_UI" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && ADS_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_ADS_RPC" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && ADFIELD_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_ADFIELD" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && PANEL_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$MITRA_PANEL_MARKER" dist/assets/*.js 2>/dev/null | head -3)
  while IFS= read -r a; do [ -n "$a" ] && KVKUI_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$KVK_UI_MARKER" dist/assets/*.js 2>/dev/null | head -3)   # 29
  while IFS= read -r a; do [ -n "$a" ] && KVKAPI_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$KVK_API_MARKER" dist/assets/*.js 2>/dev/null | head -3)   # 29
  while IFS= read -r a; do [ -n "$a" ] && SEUI_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$SIGNUPEMAIL_UI_MARKER" dist/assets/*.js 2>/dev/null | head -3)   # 30
  while IFS= read -r a; do [ -n "$a" ] && GRANTAPI_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$GRANT_API_MARKER" dist/assets/*.js 2>/dev/null | head -3)   # 30
  while IFS= read -r a; do [ -n "$a" ] && GRANTUI_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "$GRANT_UI_MARKER" dist/assets/*.js 2>/dev/null | head -3)   # 30
  for a in dist/assets/Signup-*.js; do [ -f "$a" ] && SIGNUPPAGE_CHUNKS+=("/${a#dist/}"); done
  while IFS= read -r a; do [ -n "$a" ] && STR23_CHUNKS+=("/${a#dist/}"); done < <(grep -l -- "mandi_view_today:{hi" dist/assets/*.js 2>/dev/null | head -3)   # 23: the strings chunk with the new labels
fi
say "chunk(s) holding $MORNING_MARKER / $VOICE_MARKER / $SHAREV_MARKER (the admin morning page, the 17E card+voice button and the voice backup) in dist: ${MORNING_CHUNKS[*]:-none} / ${VOICE_CHUNKS[*]:-none} / ${SHAREV_CHUNKS[*]:-none}"
say "chunk(s) still holding the OLD combined button $OLDSHARE_MARKER in dist (must be none in 17E): ${OLDSHARE_CHUNKS[*]:-none}"
say "chunk(s) holding $LINK_MARKER (17B admin link) / $WX_MARKER (17B rain banner) in dist: ${LINK_CHUNKS[*]:-none} / ${WX_CHUNKS[*]:-none}"
say "guide chunks in dist: ${GUIDE_CHUNKS[*]:-none}"
say "LiveStage chunk in dist (must be none in 10F): ${LIVE_CHUNKS[*]:-none}"
say "chunk(s) calling $SIGNUP_MARKER in dist: ${SIGNUP_CHUNKS[*]:-none}"
say "chunk(s) holding the /msp badge class ($BADGE_MARKER; it lives in the app code, not in the static HTML) in dist: ${BADGE_CHUNKS[*]:-none}"
say "strings chunk(s) holding the 23 labels (mandi_view_today) in dist: ${STR23_CHUNKS[*]:-none}"
say "chunk(s) calling $LISTING_MARKER (10G seller delete / disable) in dist: ${LISTING_CHUNKS[*]:-none}"
say "chunk(s) calling $OTP_MARKER (11A OTP sign-in) in dist: ${OTP_CHUNKS[*]:-none}"
# dist markers: a real run stops on any miss; the dry run reports them for the dist folder as it is now.
dist_markers() {
  local miss=0 a
  grep -rqF -- "Cabinet decision of 30 September 2026" dist/assets || { say "  MISSING: the corrected MSP date (30 September 2026) in dist/assets"; miss=1; }
  ! grep -rqF -- "Cabinet decision of 1 October 2026" dist/assets || { say "  STILL THERE: the old MSP date (1 October 2026) in dist/assets"; miss=1; }
  # 33
  [ -s dist/delete-account/index.html ] && grep -q 'data-testid="delete-self"' dist/delete-account/index.html && grep -q 'hello@kissansahyog.com' dist/delete-account/index.html || { say "  MISSING: the /delete-account page"; miss=1; }
  grep -lq -- '/delete-account<' dist/sitemap*.xml 2>/dev/null || say "  note: /delete-account is not in the sitemap (not a problem)"
  grep -q 'data-testid="privacy-updated"' dist/privacy/index.html 2>/dev/null || { say "  MISSING: the new privacy page"; miss=1; }
  grep -q 'data-testid="about-gov-sources"' dist/about/index.html 2>/dev/null || { say "  MISSING: the not-a-government-service section on /about"; miss=1; }
  grep -rqF -- "request_weather_cell" dist/assets || { say "  MISSING: request_weather_cell (needed before migration 0082)"; miss=1; }
  # 34
  for m in admin_list_followups renew_my_listing add_my_listing_photos cat-toggle; do grep -rqF -- "$m" dist/assets || { say "  MISSING: $m"; miss=1; }; done
  grep -qF "$EXPECT_DATE_EN" dist/privacy/index.html || { say "  MISSING: the updated privacy page (date $EXPECT_DATE_EN)"; miss=1; }
  # 32w: the new mic text (Hindi + English, prerendered) and the new search box code
  grep -q 'रिकॉर्डिंग हमारे पास नहीं आती' dist/privacy/index.html || { say "  MISSING: the new Hindi microphone text on /privacy"; miss=1; }
  grep -qF 'your phone’s own voice service (usually Google)' dist/privacy/index.html || { say "  MISSING: the new English microphone text on /privacy"; miss=1; }
  ! grep -q 'ऐप में छोटी रिकॉर्डिंग हमारे सर्वर' dist/privacy/index.html || { say "  STILL THERE: the old Hindi microphone text on /privacy"; miss=1; }
  grep -rqF -- 'search_hint_short' dist/assets || { say "  MISSING: search_hint_short (the new search box hint)"; miss=1; }
  grep -rqF -- 'home-search-h' dist/assets || { say "  MISSING: home-search-h (the search box at the top of Home)"; miss=1; }
  ! grep -rqF -- 'home_search_chip_mandi' dist/assets || { say "  STILL THERE: the four old search shortcut buttons (home_search_chip_mandi)"; miss=1; }
  [ ${#GUIDE_CHUNKS[@]} -ge 2 ] || { say "  MISSING: GuideHub/GuideDemoPage chunks (the 10C guide is not in this build)"; miss=1; }
  for a in "${GUIDE_CHUNKS[@]}"; do grep -q "$GUIDE_MARKER" "dist$a" || { say "  MISSING: $GUIDE_MARKER in dist$a"; miss=1; }; done
  [ ${#LIVE_CHUNKS[@]} -eq 0 ] || { say "  STILL THERE: ${LIVE_CHUNKS[*]} (the removed 10D live hero stage)"; miss=1; }
  [ ${#SIGNUP_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $SIGNUP_MARKER (the 10E phone-only sign-up)"; miss=1; }
  [ ${#BADGE_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $BADGE_MARKER (the 10F /msp last-price badge)"; miss=1; }
  [ ${#LISTING_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $LISTING_MARKER (the 10G seller delete / disable)"; miss=1; }
  [ ${#OTP_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $OTP_MARKER (the 11A OTP sign-in)"; miss=1; }
  # 22: Mitra at the offer, on ads, and the statement; and NOT on the sign-up page any more.
  [ ${#OFFER_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $MITRA_OFFER_MARKER (the 22 Mitra dropdown on the offer form)"; miss=1; }
  [ ${#CHOICE_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $MITRA_CHOICE_RPC (the 22 first-offer check)"; miss=1; }
  [ ${#SAVE_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $MITRA_SAVE_RPC (the 22 save of the Mitra with the first offer)"; miss=1; }
  [ ${#STMT_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $MITRA_STMT_RPC (the 22D statement)"; miss=1; }
  [ ${#STMTUI_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $MITRA_STMT_UI (the 22D Statement button)"; miss=1; }
  [ ${#ADS_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $MITRA_ADS_RPC (the 22 Mitra ads list)"; miss=1; }
  [ ${#ADFIELD_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $MITRA_ADFIELD (the 22 Mitra pick in the announcement form)"; miss=1; }
  [ ${#PANEL_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $MITRA_PANEL_MARKER (the admin Kissan Mitra panel)"; miss=1; }
  [ ${#KVKUI_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $KVK_UI_MARKER (the 29 admin KVK questions panel)"; miss=1; }
  [ ${#KVKAPI_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $KVK_API_MARKER (the 29 KVK answer call)"; miss=1; }
  [ ${#SEUI_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $SIGNUPEMAIL_UI_MARKER (the 30 e-mail registration page)"; miss=1; }
  [ ${#GRANTAPI_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $GRANT_API_MARKER (the 30 Make admin call)"; miss=1; }
  [ ${#GRANTUI_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $GRANT_UI_MARKER (the 30 Make admin button)"; miss=1; }
  [ ${#SIGNUPPAGE_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/Signup-*.js (the sign-up page chunk cannot be checked)"; miss=1; }
  for a in "${SIGNUPPAGE_CHUNKS[@]}"; do for m in "${SIGNUP_FORBIDDEN[@]}"; do grep -q -- "$m" "dist$a" && { say "  STILL THERE: '$m' in dist$a (the sign-up page must no longer have the Mitra dropdown)"; miss=1; }; done; done
  if [ -f dist/signup/index.html ]; then for m in "${SIGNUP_FORBIDDEN[@]}"; do grep -q -- "$m" dist/signup/index.html && { say "  STILL THERE: '$m' in dist/signup/index.html"; miss=1; }; done; fi
  [ ${#LINK_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $LINK_MARKER (the 17B admin link to /admin/morning, regression)"; miss=1; }
  [ ${#WX_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $WX_MARKER (the 17B /mausam rain banner on the one rain verdict, regression)"; miss=1; }
  csp_media_src_ok < dist/_headers || { say "  MISSING: dist/_headers Content-Security-Policy has no media-src with data: (the voice would not play)"; miss=1; }
  [ ${#MORNING_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $MORNING_MARKER (the admin page /admin/morning)"; miss=1; }
  [ ${#VOICE_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $VOICE_MARKER (the 17E main card + voice share button)"; miss=1; }
  grep -l -- "$CARDMSG_MARKER" dist/assets/*.js >/dev/null 2>&1 || { say "  MISSING: no dist/assets/*.js holds $CARDMSG_MARKER (the 17D card + message backup button)"; miss=1; }
  grep -l -- "$VIDEONONE_MARKER" dist/assets/*.js >/dev/null 2>&1 || { say "  MISSING: no dist/assets/*.js holds $VIDEONONE_MARKER (the 17E no-video line)"; miss=1; }
  [ ${#SHAREV_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $SHAREV_MARKER (the voice backup button)"; miss=1; }
  [ ${#OLDSHARE_CHUNKS[@]} -eq 0 ] || { say "  STILL THERE: $OLDSHARE_MARKER in ${OLDSHARE_CHUNKS[*]} (the old combined share button must be gone)"; miss=1; }
  for a in dist/sitemap*.xml; do if [ -f "$a" ] && grep -q -- "$MORNING_ROUTE" "$a"; then say "  STILL THERE: $MORNING_ROUTE in $a (the admin page must never be in a sitemap)"; miss=1; fi; done
  if grep -q -- "$MORNING_ROUTE" public/search-index.json 2>/dev/null; then say "  STILL THERE: $MORNING_ROUTE in public/search-index.json"; miss=1; fi
  if [ -e "dist${MORNING_ROUTE}/index.html" ]; then say "  STILL THERE: dist${MORNING_ROUTE}/index.html (the admin page must not be prerendered)"; miss=1; fi
  [ ${#HIST_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js reads $HIST_MARKER (the 15A history read)"; miss=1; }
  [ ${#AVG_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $AVG_TESTID (the 15A 5-year-average block)"; miss=1; }
  [ ${#NOTE_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds '$NOTE_MARKER' (the 15A not-a-forecast sentence)"; miss=1; }
  [ ${#ANN_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js calls $ANN_MARKER (the 14A home announcement cards)"; miss=1; }
  grep -lq -- "$ANN_TESTID" dist/assets/*.js 2>/dev/null || { say "  MISSING: $ANN_TESTID in dist/assets/*.js (the 14A card component)"; miss=1; }
  [ ${#ADMIN_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $ADMIN_MARKER (the 14A security panel / admin chunk)"; miss=1; }
  [ ${#SHELL_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $SHELL_MARKER (the 14A admin shell)"; miss=1; }
  [ ${#LOGAPI_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $LOGAPI_MARKER (the 14A action-log wrapper)"; miss=1; }
  [ -s "dist/festival/neelkanth.webp" ] || { say "  MISSING: dist/festival/neelkanth.webp (kept for announcements)"; miss=1; }
  if grep -q 'data-testid="festival-card"\|data-testid="announcement-card"\|data-testid="announcements"' dist/index.html 2>/dev/null; then say "  STILL THERE: a festival / announcement card in dist/index.html (it must never be prerendered)"; miss=1; fi
  { [ -f functions/api/admin/sms-balance.js ] && [ -f functions/lib/admin-auth.js ]; } || { say "  MISSING: the admin Pages Functions (functions/api/admin/sms-balance.js, functions/lib/admin-auth.js)"; miss=1; }
  [ ${#MKT_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds '$MKT_MARKER' (the 12B Hindi mandi names)"; miss=1; }
  grep -lq -- "$TICKER_MARKER" dist/assets/*.css 2>/dev/null || { say "  MISSING: $TICKER_MARKER in dist/assets/*.css (the 12B ticker speed)"; miss=1; }
  grep -lq -- "$TICKER_MARKER" dist/assets/Homepage-*.js 2>/dev/null || { say "  MISSING: $TICKER_MARKER in the Homepage chunk (the 12B ticker speed)"; miss=1; }
  for a in "$HOME_MARKER" "${HERO_MARKERS[@]}"; do
    grep -q "$a" dist/index.html 2>/dev/null && say "  dist/index.html has $a" || { say "  MISSING: $a in dist/index.html"; miss=1; }
  done
  for a in "${REMOVED_MARKERS[@]}"; do
    grep -q "$a" dist/index.html 2>/dev/null && { say "  STILL THERE: $a in dist/index.html (removed in 10F)"; miss=1; } || say "  dist/index.html has no $a (removed in 10F)"
  done
  for f in dist/index.html dist/about/index.html; do
    grep -q "$WA_URL" "$f" 2>/dev/null && say "  $f has the WhatsApp channel link" || { say "  MISSING: the channel link $WA_URL in $f"; miss=1; }
    grep -q "$WA_REL" "$f" 2>/dev/null && say "  $f has $WA_REL" || { say "  MISSING: $WA_REL in $f"; miss=1; }
  done
  grep -q 'data-testid="wa-channel-link"' dist/about/index.html 2>/dev/null || { say "  MISSING: the footer channel link (wa-channel-link) in dist/about/index.html"; miss=1; }
  # 23: the static HTML holds NO price, NO price date and NO "कल का भाव / पिछला भाव" claim; the neutral placeholders are there instead.
  grep -q 'data-testid="snapshot-placeholder"' dist/msp/index.html 2>/dev/null && say "  dist/msp/index.html has data-testid=\"snapshot-placeholder\"" || { say "  MISSING: data-testid=\"snapshot-placeholder\" in dist/msp/index.html"; miss=1; }
  grep -q 'data-testid="snapshot-placeholder"' dist/msp/chana/index.html 2>/dev/null && say "  dist/msp/chana/index.html has data-testid=\"snapshot-placeholder\"" || { say "  MISSING: data-testid=\"snapshot-placeholder\" in dist/msp/chana/index.html"; miss=1; }
  grep -q 'data-testid="ticker-placeholder"' dist/index.html 2>/dev/null && say "  dist/index.html has data-testid=\"ticker-placeholder\"" || { say "  MISSING: data-testid=\"ticker-placeholder\" in dist/index.html"; miss=1; }
  for f in dist/index.html dist/msp/index.html dist/msp/chana/index.html; do
    [ -f "$f" ] || { say "  MISSING: $f"; miss=1; continue; }
    for m in "${STALE_FORBIDDEN[@]}"; do grep -q -- "$m" "$f" && { say "  STILL THERE: '$m' in $f (the static HTML must carry no price date claim)"; miss=1; }; done
  done
  for m in 'कल का भाव' 'पिछला भाव'; do
    hits="$(grep -rl --include=index.html -- "$m" dist 2>/dev/null | head -3 | tr '\n' ' ')"
    [ -z "$hits" ] || { say "  STILL THERE: '$m' in $hits(and maybe more: no prerendered page may carry it)"; miss=1; }
  done
  [ ${#STR23_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds mandi_view_today (the 23 labels)"; miss=1; }
  for a in "${STR23_CHUNKS[@]}"; do for m in "${LABELS23[@]}"; do grep -q -- "$m" "dist$a" || { say "  MISSING: '$m' in dist$a"; miss=1; }; done; done
  # 13A: footer wording + the Browse chunk's new test ids.
  grep -q -- "$FOOT_NEW_HI" dist/index.html 2>/dev/null && say "  dist/index.html footer has '· भारत'" || { say "  MISSING: the new footer line in dist/index.html"; miss=1; }
  grep -q -- "$FOOT_OLD_HI" dist/index.html 2>/dev/null && { say "  STILL THERE: '$FOOT_OLD_HI' in dist/index.html"; miss=1; } || true
  [ ${#STR_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no chunk holds footer_company_place"; miss=1; }
  for a in "${STR_CHUNKS[@]}"; do
    grep -q -- "$FOOT_NEW_EN" "dist$a" || { say "  MISSING: '$FOOT_NEW_EN' in dist$a"; miss=1; }
    grep -q -- "$FOOT_OLD_EN" "dist$a" && { say "  STILL THERE: '$FOOT_OLD_EN' in dist$a"; miss=1; }
  done
  [ ${#BROWSE_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no Browse chunk holds browse-sections"; miss=1; }
  for a in "${BROWSE_CHUNKS[@]}"; do for m in "${BROWSE_MARKERS[@]}"; do grep -q -- "$m" "dist$a" || { say "  MISSING: $m in dist$a"; miss=1; }; done; done
  # 17F: the strip is one row, /install is prerendered and in the sitemap, the QR file is in dist, the 17E admin button is still in the bundle.
  [ ${#STRIP_CHUNKS[@]} -ge 1 ] || { say "  MISSING: no dist/assets/*.js holds $STRIP_MARKER (the 17F install strip)"; miss=1; }
  for a in "${STRIP_CHUNKS[@]}"; do grep -q 'flex-nowrap' "dist$a" || { say "  MISSING: flex-nowrap in dist$a (the strip must be one row)"; miss=1; }; done
  [ -s "dist${INSTALL_ROUTE}/index.html" ] || { say "  MISSING: dist${INSTALL_ROUTE}/index.html (the /install page is not prerendered)"; miss=1; }
  grep -q 'FAQPage' "dist${INSTALL_ROUTE}/index.html" 2>/dev/null || { say "  MISSING: FAQPage JSON-LD in dist${INSTALL_ROUTE}/index.html"; miss=1; }
  [ -s "$QR_FILE" ] || { say "  MISSING: $QR_FILE (the install QR)"; miss=1; }
  grep -lq -- "${INSTALL_ROUTE}<" dist/sitemap*.xml 2>/dev/null || { say "  MISSING: ${INSTALL_ROUTE} in dist/sitemap*.xml"; miss=1; }
  grep -lq -- "$VOICE_MARKER" dist/assets/*.js 2>/dev/null || { say "  MISSING: $VOICE_MARKER (the 17E admin button) in the bundle: this branch lacks 17E"; miss=1; }
  # 19: every Pashupalan route is prerendered (with FAQPage JSON-LD and one H1) and listed in the sitemap.
  for r in "${PASHU_ROUTES[@]}"; do
    [ -s "dist${r}/index.html" ] || { say "  MISSING: dist${r}/index.html (the Pashupalan page is not prerendered)"; miss=1; continue; }
    grep -q 'FAQPage' "dist${r}/index.html" 2>/dev/null || { say "  MISSING: FAQPage JSON-LD in dist${r}/index.html"; miss=1; }
    grep -lq -- "${r}<" dist/sitemap*.xml 2>/dev/null || { say "  MISSING: ${r} in dist/sitemap*.xml"; miss=1; }
  done
  return $miss
}
say "+ dist markers: $HOME_MARKER + ${HERO_MARKERS[*]} in dist/index.html, none of ${REMOVED_MARKERS[*]}; no LiveStage-*.js; snapshot-placeholder in dist/msp/ (and /msp/chana) and none of ${STALE_FORBIDDEN[*]} in dist/index.html, dist/msp/index.html, dist/msp/chana/index.html; no prerendered page with the two label texts; $BADGE_MARKER in a JS chunk; the 23 labels in the strings chunk; guide chunks hold '$GUIDE_MARKER'; a chunk holds '$SIGNUP_MARKER'"
dist_markers || stop "the new build is missing a marker, still has a removed 10D hero part, or its static HTML still carries a price date claim (see above; nothing deployed)"

# ---------------------------------------------------------------- 3b. compare-gate sizes, before deploying
PRESIZE=(node scripts/batch10f/predeploy-size-check.mjs "$EV/prod-before-ship.json" dist --max-growth "$HOME_GROWTH" --min-ratio "$HOME_SHRINK")
PRESIZE_DRY=(node scripts/batch10f/predeploy-size-check.mjs "$NIGHT_SNAP" dist --max-growth "$HOME_GROWTH" --min-ratio "$HOME_SHRINK")
REPRERENDER='node --env-file=.env.production scripts/prerender.mjs && node --env-file=.env.production scripts/gen-sitemaps.mjs && node --env-file=.env.production scripts/check-prod-env.mjs --dist && node scripts/check-no-localhost-dist.mjs dist'
say "== 3b. the compare gate's page sizes on the new dist, BEFORE deploying (a loading-state capture would fail after the deploy)"
say "+ ${PRESIZE[*]}"
say "  on a failure: re-run the prerender (max 2 times): $REPRERENDER"
if [ "$DRY" = 0 ]; then
  SIZE_OK=0
  for attempt in 1 2 3; do
    if "${PRESIZE[@]}" 2>&1 | tee "$EV/predeploy-size-$STAMP-$attempt.txt"; [ "${PIPESTATUS[0]}" = 0 ]; then SIZE_OK=1; break; fi
    [ "$attempt" = 3 ] && break
    say "  a page is outside the compare limits (prerender captured it while loading?) — re-running the prerender (attempt $attempt of 2)"
    timeout 1500 bash -c "$REPRERENDER" > "$EV/reprerender-$STAMP-$attempt.log" 2>&1 || stop "the prerender re-run failed — see $EV/reprerender-$STAMP-$attempt.log (nothing deployed)"
    PR_WHY="$(prerender_check "$EV/reprerender-$STAMP-$attempt.log" "$MIN_ROUTES")" || stop "the prerender re-run check failed: $PR_WHY (nothing deployed)"
    NEW_MAIN2="$(grep -o '/assets/index-[A-Za-z0-9_-]*\.js' dist/index.html | head -1)"
    [ "$NEW_MAIN2" = "$NEW_MAIN" ] || stop "the main chunk changed during the prerender re-run ($NEW_MAIN -> $NEW_MAIN2; nothing deployed)"
    node scripts/check-no-localhost-dist.mjs dist || stop "dist contains localhost links after the prerender re-run (nothing deployed)"
    dist_markers || stop "a marker is missing after the prerender re-run (nothing deployed)"
  done
  [ "$SIZE_OK" = 1 ] || stop "after 2 prerender re-runs a page is still outside the compare-gate size limits (see $EV/predeploy-size-$STAMP-*.txt). Nothing deployed. Run the ship again later; if it repeats, send the files to the builder."
elif [ -s "$NIGHT_SNAP" ]; then
  say "  (dry run: the same size check on the freshly built dist against the read-only snapshot of the live site, $NIGHT_SNAP)"
  say "+ ${PRESIZE_DRY[*]}"
  "${PRESIZE_DRY[@]}" 2>&1 | sed 's/^/    /'
  [ "${PIPESTATUS[0]}" = 0 ] || pending "a page of the new build is outside the compare-gate size limits against the live snapshot (a real run re-runs the prerender up to 2 times first; if it repeats, send the output to the builder)"
else
  pending "no snapshot of the live site ($NIGHT_SNAP) to compare the page sizes with"
fi

# ---------------------------------------------------------------- 4-7. deploy, gates, rollback
GATES=(timeout 1500 node scripts/verify-batch9-live.mjs --base "$SITE" --out "$EV/after" --label prod-after --checks pages,compare,cors,functions,static,sw,data --snapshot "$EV/prod-before-ship.json" --max-growth "$HOME_GROWTH" --min-ratio "$HOME_SHRINK")
DEPLOY=(timeout 900 npx wrangler pages deploy dist --project-name "$PROJECT" --branch main --commit-dirty=true)
# 10F routes: plain read-only GETs; redirects are followed (Cloudflare Pages 308s /guide -> /guide/; a
# logged-out /post may end on the login page), and the final answer must be 200 and serve the new main
# chunk. Then the 10F hero markers (and none of the removed 10D ones), the /msp badge, the 10C markers,
# the 10E sign-up chunk, and the photo CSP header.
check_routes_10g() {
  local p code body ok=0 a m hdr
  for p in "${ROUTES_10F[@]}"; do
    body="$(timeout 60 curl -sL --max-redirs 5 -w '\n%{http_code}' "$SITE$p?ks_ship=$STAMP")"
    code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q "$NEW_MAIN" <<<"$body"; then
      say "PASS  [10f_routes] GET $p -> 200, serves $NEW_MAIN"
    else
      say "FAIL  [10f_routes] GET $p -> $code (new main chunk $NEW_MAIN present: $(grep -q "$NEW_MAIN" <<<"$body" && echo yes || echo no))"
      ok=1
    fi
  done
  body="$(timeout 60 curl -sL --max-redirs 5 "$SITE/?ks_ship=$STAMP-home")"
  for m in "$HOME_MARKER" "${HERO_MARKERS[@]}"; do
    if grep -q "$m" <<<"$body"; then say "PASS  [10f_home] / has $m"; else say "FAIL  [10f_home] / has no $m"; ok=1; fi
  done
  for m in "${REMOVED_MARKERS[@]}"; do
    if grep -q "$m" <<<"$body"; then say "FAIL  [10f_home] / still has $m (removed in 10F)"; ok=1; else say "PASS  [10f_home] / has no $m (removed in 10F)"; fi
  done
  body="$(timeout 60 curl -sL --max-redirs 5 -w '\n%{http_code}' "$SITE/msp?ks_ship=$STAMP-msp")"
  code="${body##*$'\n'}"
  if [ "$code" = "200" ] && grep -q "$NEW_MAIN" <<<"$body" && grep -q 'data-testid="snapshot-placeholder"' <<<"$body"; then
    say "PASS  [10f_msp] GET /msp -> 200, new main chunk, has data-testid=\"snapshot-placeholder\""
  else
    say "FAIL  [10f_msp] GET /msp -> $code (new main chunk: $(grep -q "$NEW_MAIN" <<<"$body" && echo yes || echo no), snapshot-placeholder: $(grep -q 'data-testid="snapshot-placeholder"' <<<"$body" && echo yes || echo no))"
    ok=1
  fi
  # 23: the live HTML holds no price date claim and no old badge; the neutral placeholders are there.
  for p in / /msp /msp/chana; do
    body="$(timeout 60 curl -sL --max-redirs 5 -w '\n%{http_code}' "$SITE$p?ks_ship=$STAMP-23s")"; code="${body##*$'\n'}"; hit=""
    for m in "${STALE_FORBIDDEN[@]}"; do grep -q -- "$m" <<<"$body" && hit="$hit '$m'"; done
    if [ "$code" = "200" ] && [ -z "$hit" ]; then say "PASS  [23_static] GET $p -> 200, none of ${STALE_FORBIDDEN[*]} in the live HTML"; else say "FAIL  [23_static] GET $p -> $code (the live HTML still has:${hit:- nothing})"; ok=1; fi
    if [ "$p" = "/" ]; then ph='data-testid="ticker-placeholder"'; else ph='data-testid="snapshot-placeholder"'; fi
    if grep -q -- "$ph" <<<"$body"; then say "PASS  [23_placeholder] GET $p has $ph"; else say "FAIL  [23_placeholder] GET $p has no $ph"; ok=1; fi
  done
  # 23: the live strings chunk holds the new labels (Hindi and English).
  [ ${#STR23_CHUNKS[@]} -gt 0 ] || { say "FAIL  [23_labels] no strings chunk holding mandi_view_today found in dist"; ok=1; }
  for a in "${STR23_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"; hit=""
    for m in "${LABELS23[@]}"; do grep -q -- "$m" <<<"$body" || hit="$hit '$m'"; done
    if [ "$code" = "200" ] && [ -z "$hit" ]; then say "PASS  [23_labels] GET $a -> 200, holds the new labels (आज का भाव, आज का भाव देखें, Today's price, ...)"; else say "FAIL  [23_labels] GET $a -> $code (missing:${hit:- none})"; ok=1; fi
  done
  # 12B: the new ticker code is live (Hindi mandi names chunk, measured-speed CSS / Homepage chunk).
  [ ${#MKT_CHUNKS[@]} -gt 0 ] || { say "FAIL  [12b_ticker] no chunk holding '$MKT_MARKER' found in dist"; ok=1; }
  for a in "${MKT_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '
%{http_code}' "$SITE$a")"; code="${body##*$'
'}"
    if [ "$code" = "200" ] && grep -q "$MKT_MARKER" <<<"$body"; then say "PASS  [12b_ticker] GET $a -> 200, holds the Hindi mandi names"; else say "FAIL  [12b_ticker] GET $a -> $code"; ok=1; fi
  done
  [ ${#TICKER_CHUNKS[@]} -gt 0 ] || { say "FAIL  [12b_ticker] no file holding $TICKER_MARKER found in dist"; ok=1; }
  for a in "${TICKER_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '
%{http_code}' "$SITE$a")"; code="${body##*$'
'}"
    if [ "$code" = "200" ] && grep -q -- "$TICKER_MARKER" <<<"$body"; then say "PASS  [12b_ticker] GET $a -> 200, holds $TICKER_MARKER"; else say "FAIL  [12b_ticker] GET $a -> $code"; ok=1; fi
  done
  # 14A: live chunks hold the announcement cards and the admin console; the admin function answers 401 without a session.
  for pair in "ANN:$ANN_MARKER" "ADMIN:$ADMIN_MARKER" "SHELL:$SHELL_MARKER" "LOGAPI:$LOGAPI_MARKER"; do
    var="${pair%%:*}_CHUNKS[@]"; mk="${pair#*:}"; found=0
    for a in "${!var}"; do
      found=1
      body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"
      if [ "$code" = "200" ] && grep -q -- "$mk" <<<"$body"; then say "PASS  [14a_chunks] GET $a -> 200, holds $mk"; else say "FAIL  [14a_chunks] GET $a -> $code (marker $mk)"; ok=1; fi
    done
    [ "$found" = 1 ] || { say "FAIL  [14a_chunks] no chunk holding $mk found in dist"; ok=1; }
  done
  code="$(timeout 60 curl -s -o /dev/null -w '%{http_code}' "$SITE/api/admin/sms-balance?ks_ship=$STAMP")"
  if [ "$code" = "401" ]; then say "PASS  [14a_admin_fn] GET /api/admin/sms-balance without a session -> 401"; else say "FAIL  [14a_admin_fn] GET /api/admin/sms-balance without a session -> $code (expected 401)"; ok=1; fi
  code="$(timeout 60 curl -s -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -H "apikey: $PROD_ANON" -H "Authorization: Bearer $PROD_ANON" -d '{}' "$PROD_URL/rest/v1/rpc/get_active_announcements")"
  if [ "$code" = "200" ]; then say "PASS  [14a_db] get_active_announcements() answers 200 on production"; else say "FAIL  [14a_db] get_active_announcements() -> $code"; ok=1; fi
  # 17D: the NEW AdminMorning chunk is live (the two share buttons, and NOT the old combined one); /admin/morning is in no sitemap, not in the search index, not prerendered; the probe still answers forbidden.
  [ ${#MORNING_CHUNKS[@]} -gt 0 ] || { say "FAIL  [17a_chunks] no chunk holding $MORNING_MARKER found in dist"; ok=1; }
  for a in "${MORNING_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q -- "$MORNING_MARKER" <<<"$body" && grep -q -- "$VOICE_MARKER" <<<"$body" && grep -q -- "$SHAREV_MARKER" <<<"$body" && grep -q -- "$CARDMSG_MARKER" <<<"$body" && grep -q -- "$VIDEONONE_MARKER" <<<"$body" && ! grep -q -- "$OLDSHARE_MARKER" <<<"$body"; then say "PASS  [17e_share] GET $a -> 200, holds $MORNING_MARKER, $VOICE_MARKER, $SHAREV_MARKER, $CARDMSG_MARKER and $VIDEONONE_MARKER, and no $OLDSHARE_MARKER"; else say "FAIL  [17e_share] GET $a -> $code (needs $MORNING_MARKER + $VOICE_MARKER + $SHAREV_MARKER and no $OLDSHARE_MARKER)"; ok=1; fi
  done
  for sm in /sitemap.xml /sitemap-pages.xml; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$sm?ks_ship=$STAMP-sm")"; code="${body##*$'\n'}"
    if [ "$code" = "200" ] && ! grep -q -- "$MORNING_ROUTE" <<<"$body"; then say "PASS  [17a_sitemap] GET $sm -> 200, no $MORNING_ROUTE"; else say "FAIL  [17a_sitemap] GET $sm -> $code or it lists $MORNING_ROUTE"; ok=1; fi
  done
  if grep -q -- "$MORNING_ROUTE" public/search-index.json 2>/dev/null; then say "FAIL  [17a_search] $MORNING_ROUTE is in public/search-index.json"; ok=1; else say "PASS  [17a_search] $MORNING_ROUTE is not in public/search-index.json"; fi
  body="$(timeout 60 curl -sL --max-redirs 5 "$SITE$MORNING_ROUTE?ks_ship=$STAMP-pre")"
  if grep -q 'data-testid="morning-post-admin"' <<<"$body"; then say "FAIL  [17a_prerender] GET $MORNING_ROUTE serves admin content without a login (it must not be prerendered)"; ok=1; else say "PASS  [17a_prerender] GET $MORNING_ROUTE serves no admin content in the HTML"; fi
  # 17F: the install page, the QR file, the sitemap entry and the one-row strip are live; the 17E admin button string is still live.
  body="$(timeout 60 curl -sL --max-redirs 5 -w '\n%{http_code}' "$SITE/install?ks_ship=$STAMP-17f")"; code="${body##*$'\n'}"
  if [ "$code" = "200" ] && grep -q 'FAQPage' <<<"$body" && grep -q 'इंस्टॉल' <<<"$body"; then say "PASS  [17f_install_page] GET /install -> 200, has the FAQ JSON-LD and the Hindi title"; else say "FAIL  [17f_install_page] GET /install -> $code (no FAQPage / Hindi text in the HTML)"; ok=1; fi
  code="$(timeout 60 curl -s -o /dev/null -w '%{http_code}|%{content_type}' "$SITE/images/install-qr.svg?ks_ship=$STAMP-17f")"
  if [ "${code%%|*}" = "200" ] && [[ "${code#*|}" == *svg* ]]; then say "PASS  [17f_qr_file] GET /images/install-qr.svg -> 200 (${code#*|})"; else say "FAIL  [17f_qr_file] GET /images/install-qr.svg -> $code (expected 200 + svg)"; ok=1; fi
  body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE/sitemap-pages.xml?ks_ship=$STAMP-17f")"; code="${body##*$'\n'}"
  if [ "$code" = "200" ] && grep -q '/install<' <<<"$body"; then say "PASS  [17f_sitemap] GET /sitemap-pages.xml -> 200, lists /install"; else say "FAIL  [17f_sitemap] /sitemap-pages.xml -> $code or it does not list /install"; ok=1; fi
  [ ${#STRIP_CHUNKS[@]} -gt 0 ] || { say "FAIL  [17f_strip] no chunk holding $STRIP_MARKER found in dist"; ok=1; }
  for a in "${STRIP_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q -- "$STRIP_MARKER" <<<"$body" && grep -q -- 'flex-nowrap' <<<"$body"; then say "PASS  [17f_strip] GET $a -> 200, the install strip is a no-wrap (one row) layout"; else say "FAIL  [17f_strip] GET $a -> $code (marker or flex-nowrap missing)"; ok=1; fi
  done
  for a in "${VOICE_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q -- "$VOICE_MARKER" <<<"$body"; then say "PASS  [17f_17e_button] GET $a -> 200, still holds the 17E admin button ($VOICE_MARKER)"; else say "FAIL  [17f_17e_button] GET $a -> $code (the 17E admin button string is missing: a build without 17E?)"; ok=1; fi
  done
  # 19: every Pashupalan page is live (200, FAQPage JSON-LD, Hindi text) and the sitemap lists them (read-only GETs).
  for r in "${PASHU_ROUTES[@]}"; do
    body="$(timeout 60 curl -sL --max-redirs 5 -w '\n%{http_code}' "$SITE$r?ks_ship=$STAMP-20")"; code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q 'FAQPage' <<<"$body" && grep -q 'पशुपालन\|पशुपालक\|देसी' <<<"$body"; then say "PASS  [19_page] GET $r -> 200, has FAQPage JSON-LD and Hindi text"; else say "FAIL  [19_page] GET $r -> $code (no FAQPage / Hindi text in the HTML)"; ok=1; fi
  done
  body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE/sitemap-pages.xml?ks_ship=$STAMP-20")"; code="${body##*$'\n'}"
  PASHU_MISSING=""; for r in "${PASHU_ROUTES[@]}"; do grep -q -- "${r}<" <<<"$body" || PASHU_MISSING="$PASHU_MISSING $r"; done
  if [ "$code" = "200" ] && [ -z "$PASHU_MISSING" ]; then say "PASS  [19_sitemap] GET /sitemap-pages.xml -> 200, lists all eight /pashupalan pages"; else say "FAIL  [19_sitemap] /sitemap-pages.xml -> $code or missing:$PASHU_MISSING"; ok=1; fi
  # 16G: the home page and /mausam answer 200 (read-only GETs).
  for pg in / /mausam; do
    code="$(timeout 60 curl -sL -o /dev/null --max-redirs 5 -w '%{http_code}' "$SITE$pg?ks_ship=$STAMP-16g")"
    if [ "$code" = "200" ]; then say "PASS  [16g_page] GET $pg -> 200"; else say "FAIL  [16g_page] GET $pg -> $code"; ok=1; fi
  done
  # 15A: the live chunks hold the history read, the 5-year-average block and the not-a-forecast sentence; the table answers 200.
  for pair in "HIST:$HIST_MARKER" "AVG:$AVG_TESTID" "NOTE:$NOTE_MARKER"; do
    var="${pair%%:*}_CHUNKS[@]"; mk="${pair#*:}"; found=0
    for a in "${!var}"; do
      found=1
      body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"
      if [ "$code" = "200" ] && grep -q -- "$mk" <<<"$body"; then say "PASS  [15a_chunks] GET $a -> 200, holds $mk"; else say "FAIL  [15a_chunks] GET $a -> $code (marker $mk)"; ok=1; fi
    done
    [ "$found" = 1 ] || { say "FAIL  [15a_chunks] no chunk holding $mk found in dist"; ok=1; }
  done
  code="$(timeout 60 curl -s -o /dev/null -w '%{http_code}' -H "apikey: $PROD_ANON" -H "Authorization: Bearer $PROD_ANON" "$PROD_URL/rest/v1/mandi_monthly_history?select=commodity_en&limit=1")"
  if [ "$code" = "200" ]; then say "PASS  [15a_db] mandi_monthly_history answers 200 on production (anonymous select, one row)"; else say "FAIL  [15a_db] mandi_monthly_history -> $code"; ok=1; fi
  # 13A: live Browse chunk and footer string carry the new code.
  [ ${#BROWSE_CHUNKS[@]} -gt 0 ] || { say "FAIL  [13a_browse] no Browse chunk found in dist"; ok=1; }
  for a in "${BROWSE_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s "$SITE$a")"; hit=1
    for m in "${BROWSE_MARKERS[@]}"; do grep -q -- "$m" <<<"$body" || hit=0; done
    if [ "$hit" = 1 ]; then say "PASS  [13a_browse] GET $a holds the new Browse test ids"; else say "FAIL  [13a_browse] GET $a lacks a new Browse marker"; ok=1; fi
  done
  for a in "${STR_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s "$SITE$a")"
    if grep -q -- "$FOOT_NEW_EN" <<<"$body" && ! grep -q -- "$FOOT_OLD_EN" <<<"$body"; then say "PASS  [13a_footer] GET $a has '· India' and not '$FOOT_OLD_EN'"; else say "FAIL  [13a_footer] GET $a footer string wrong"; ok=1; fi
  done
  body="$(timeout 60 curl -s "$SITE/?ks_ship=$STAMP")"
  if grep -q -- "$FOOT_NEW_HI" <<<"$body" && ! grep -q -- "$FOOT_OLD_HI" <<<"$body"; then say "PASS  [13a_footer] GET / footer says '· भारत'"; else say "FAIL  [13a_footer] GET / footer line wrong"; ok=1; fi
  [ ${#BADGE_CHUNKS[@]} -gt 0 ] || { say "FAIL  [10f_msp] no chunk holding $BADGE_MARKER found in dist"; ok=1; }
  [ ${#LISTING_CHUNKS[@]} -gt 0 ] || { say "FAIL  [10g_listing] no chunk calling $LISTING_MARKER found in dist"; ok=1; }
  for a in "${LISTING_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"
    code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q "$LISTING_MARKER" <<<"$body"; then say "PASS  [10g_listing] GET $a -> 200, holds $LISTING_MARKER"; else say "FAIL  [10g_listing] GET $a -> $code"; ok=1; fi
  done
  [ ${#OTP_CHUNKS[@]} -gt 0 ] || { say "FAIL  [11a_otp] no chunk calling $OTP_MARKER found in dist"; ok=1; }
  for a in "${OTP_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"
    code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q "$OTP_MARKER" <<<"$body"; then say "PASS  [11a_otp] GET $a -> 200, holds $OTP_MARKER"; else say "FAIL  [11a_otp] GET $a -> $code"; ok=1; fi
  done
  # 12A: the OTP Pages Functions still answer; the switches are EXACTLY what they were before the deploy.
  timeout 120 node scripts/batch11a/prod-probes.mjs live "$SITE" || ok=1
  CFG1="$(timeout 60 curl -s -H 'Accept: application/json' "$SITE/api/otp/config?ks_ship=$STAMP-post" 2>/dev/null)"
  OTP1="$(printf '%s' "$CFG1" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log(typeof j.otp_required==='boolean'&&typeof j.session_enforced==='boolean'?'otp_required='+j.otp_required+' session_enforced='+j.session_enforced:'')}catch(e){console.log('')}})")"
  if [ -n "$OTP1" ] && [ "$OTP1" = "$OTP0" ]; then say "PASS  [12a_switches] /api/otp/config after the deploy: $OTP1 (same as before: $OTP0)"; else say "FAIL  [12a_switches] /api/otp/config after the deploy: '${OTP1:-not JSON}' (before: $OTP0)"; ok=1; fi
  # 12A: the new link is live on the home page and in the footer of a content page.
  for p in / /about; do
    body="$(timeout 60 curl -sL --max-redirs 5 "$SITE$p?ks_ship=$STAMP-wa")"
    if grep -q "$WA_URL" <<<"$body" && grep -q "$WA_REL" <<<"$body"; then say "PASS  [12a_whatsapp] GET $p has the channel link with $WA_REL"; else say "FAIL  [12a_whatsapp] GET $p lacks the channel link or $WA_REL"; ok=1; fi
  done
  body="$(timeout 60 curl -sL --max-redirs 5 "$SITE/about?ks_ship=$STAMP-wa2")"
  if grep -q 'data-testid="wa-channel-link"' <<<"$body"; then say "PASS  [12a_whatsapp] GET /about has the footer link"; else say "FAIL  [12a_whatsapp] GET /about has no footer link"; ok=1; fi
  for a in "${BADGE_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"
    code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q "$BADGE_MARKER" <<<"$body"; then say "PASS  [10f_msp] GET $a -> 200, holds $BADGE_MARKER"; else say "FAIL  [10f_msp] GET $a -> $code"; ok=1; fi
  done
  [ ${#GUIDE_CHUNKS[@]} -gt 0 ] || { say "FAIL  [10c_markers] no guide chunk names found in dist"; ok=1; }
  for a in "${GUIDE_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"
    code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q "$GUIDE_MARKER" <<<"$body"; then
      say "PASS  [10c_markers] GET $a -> 200, holds $GUIDE_MARKER"
    else
      say "FAIL  [10c_markers] GET $a -> $code (marker $GUIDE_MARKER present: $(grep -q "$GUIDE_MARKER" <<<"$body" && echo yes || echo no))"
      ok=1
    fi
  done
  [ ${#SIGNUP_CHUNKS[@]} -gt 0 ] || { say "FAIL  [10e_markers] no chunk calling $SIGNUP_MARKER found in dist"; ok=1; }
  for a in "${SIGNUP_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"
    code="${body##*$'\n'}"
    if [ "$code" = "200" ] && grep -q "$SIGNUP_MARKER" <<<"$body"; then
      say "PASS  [10e_markers] GET $a -> 200, holds $SIGNUP_MARKER"
    else
      say "FAIL  [10e_markers] GET $a -> $code (marker $SIGNUP_MARKER present: $(grep -q "$SIGNUP_MARKER" <<<"$body" && echo yes || echo no))"
      ok=1
    fi
  done
  # 17B (regression, must be unchanged in 17E): the live site must send a CSP with media-src and data: (so the voice can play); the admin link and the rain banner chunks are live.
  hdr="$(timeout 60 curl -sI "$SITE/?ks_ship=$STAMP-csp-media")"
  if csp_media_src_ok <<<"$hdr"; then say "PASS  [17e_csp_unchanged] GET / Content-Security-Policy has media-src with data:"; else say "FAIL  [17e_csp_unchanged] GET / Content-Security-Policy has no media-src with data: (the voice stays blocked)"; ok=1; fi
  for pair in "LINK:$LINK_MARKER" "WX:$WX_MARKER"; do
    var="${pair%%:*}_CHUNKS[@]"; mk="${pair#*:}"; found=0
    for a in "${!var}"; do
      found=1
      body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"
      if [ "$code" = "200" ] && grep -q -- "$mk" <<<"$body"; then say "PASS  [17b_regress_chunks] GET $a -> 200, holds $mk"; else say "FAIL  [17b_regress_chunks] GET $a -> $code (marker $mk)"; ok=1; fi
    done
    [ "$found" = 1 ] || { say "FAIL  [17b_regress_chunks] no chunk holding $mk found in dist"; ok=1; }
  done
  hdr="$(timeout 60 curl -sI "$SITE/?ks_ship=$STAMP-csp")"
  if csp_img_src_has_prod <<<"$hdr"; then
    say "PASS  [10e_csp] GET / Content-Security-Policy img-src contains $PROD_IMG_HOST"
  else
    say "FAIL  [10e_csp] GET / Content-Security-Policy img-src does not contain $PROD_IMG_HOST (listing photos blocked)"
    ok=1
  fi
  # 23: the main chunk really changed. 22 (regression): the sign-up page has no Mitra dropdown; the offer form, ads and statement code are live; the database still has the four Batch 22 functions.
  body="$(timeout 60 curl -sL --max-redirs 5 "$SITE/?ks_ship=$STAMP-22main")"
  LIVE_NOW_MAIN="$(printf '%s' "$body" | grep -o '/assets/index-[A-Za-z0-9_-]*\.js' | head -1)"
  if [ -n "$LIVE_NOW_MAIN" ] && [ "$LIVE_NOW_MAIN" = "$NEW_MAIN" ] && [ "$LIVE_NOW_MAIN" != "$BEFORE_MAIN" ]; then say "PASS  [23_main] the live main chunk is the new one ($LIVE_NOW_MAIN), not the previous ($BEFORE_MAIN)"; else say "FAIL  [23_main] live main chunk '$LIVE_NOW_MAIN' (expected the new $NEW_MAIN, previous was $BEFORE_MAIN)"; ok=1; fi
  [ ${#SIGNUPPAGE_CHUNKS[@]} -gt 0 ] || { say "FAIL  [22_signup] no Signup chunk found in dist"; ok=1; }
  for a in "${SIGNUPPAGE_CHUNKS[@]}"; do
    body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"; hit=""
    for m in "${SIGNUP_FORBIDDEN[@]}"; do grep -q -- "$m" <<<"$body" && hit="$hit $m"; done
    if [ "$code" = "200" ] && [ -z "$hit" ]; then say "PASS  [22_signup] GET $a -> 200, the sign-up page has no Mitra dropdown text"; else say "FAIL  [22_signup] GET $a -> $code (Mitra dropdown text still in it:${hit:- none})"; ok=1; fi
  done
  body="$(timeout 60 curl -sL --max-redirs 5 "$SITE/signup?ks_ship=$STAMP-22su")"; hit=""
  for m in "${SIGNUP_FORBIDDEN[@]}"; do grep -q -- "$m" <<<"$body" && hit="$hit $m"; done
  if [ -z "$hit" ]; then say "PASS  [22_signup] GET /signup html has no Mitra dropdown text"; else say "FAIL  [22_signup] GET /signup html has:$hit"; ok=1; fi
  for pair in "OFFER:$MITRA_OFFER_MARKER" "CHOICE:$MITRA_CHOICE_RPC" "SAVE:$MITRA_SAVE_RPC" "STMT:$MITRA_STMT_RPC" "STMTUI:$MITRA_STMT_UI" "ADS:$MITRA_ADS_RPC" "ADFIELD:$MITRA_ADFIELD" "PANEL:$MITRA_PANEL_MARKER" "KVKUI:$KVK_UI_MARKER" "KVKAPI:$KVK_API_MARKER" "SEUI:$SIGNUPEMAIL_UI_MARKER" "GRANTAPI:$GRANT_API_MARKER" "GRANTUI:$GRANT_UI_MARKER"; do
    var="${pair%%:*}_CHUNKS[@]"; mk="${pair#*:}"; found=0
    for a in "${!var}"; do
      found=1
      body="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE$a")"; code="${body##*$'\n'}"
      if [ "$code" = "200" ] && grep -q -- "$mk" <<<"$body"; then say "PASS  [22_chunks] GET $a -> 200, holds $mk"; else say "FAIL  [22_chunks] GET $a -> $code (marker $mk)"; ok=1; fi
    done
    [ "$found" = 1 ] || { say "FAIL  [22_chunks] no chunk holding $mk found in dist"; ok=1; }
  done
  # 33: the new pages are live
  body="$(timeout 60 curl -sL --max-redirs 5 -w '\n%{http_code}' "$SITE/delete-account?ks_ship=$STAMP-33")"
  if [ "${body##*$'\n'}" = 200 ] && grep -q 'data-testid="delete-self"' <<<"$body"; then say "PASS  [33_delete] /delete-account is live"; else say "FAIL  [33_delete] /delete-account"; ok=1; fi
  body="$(timeout 60 curl -sL --max-redirs 5 "$SITE/privacy?ks_ship=$STAMP-33")"
  if grep -q 'data-testid="privacy-updated"' <<<"$body" && grep -qF "$EXPECT_DATE_EN" <<<"$body"; then say "PASS  [33_privacy] the privacy page is live with the new date ($EXPECT_DATE_EN)"; else say "FAIL  [33_privacy] /privacy (date $EXPECT_DATE_EN)"; ok=1; fi
  # 32w: the new microphone text, as a visitor (and Google's reviewer) will read it
  if grep -q 'रिकॉर्डिंग हमारे पास नहीं आती' <<<"$body" && grep -qF 'your phone’s own voice service (usually Google)' <<<"$body" && ! grep -q 'ऐप में छोटी रिकॉर्डिंग हमारे सर्वर' <<<"$body"; then say "PASS  [32w_privacy_mic] /privacy has the new microphone text (app: phone's own voice service; website: browser service or Gemini), old text gone"; else say "FAIL  [32w_privacy_mic] /privacy microphone text"; ok=1; fi
  # 32w: the live code holds the new search box and not the old shortcut buttons
  for mk in search_hint_short home-search-h; do
    found=0
    while IFS= read -r a; do
      [ -n "$a" ] || continue; found=1
      cbody="$(timeout 60 curl -s -w '\n%{http_code}' "$SITE/${a#dist/}")"; ccode="${cbody##*$'\n'}"
      if [ "$ccode" = "200" ] && grep -q -- "$mk" <<<"$cbody" && ! grep -q 'home_search_chip_mandi' <<<"$cbody"; then say "PASS  [32w_chunks] GET /${a#dist/} -> 200, holds $mk, no old shortcut buttons"; else say "FAIL  [32w_chunks] GET /${a#dist/} -> $ccode (marker $mk)"; ok=1; fi
    done < <(grep -lF -- "$mk" dist/assets/*.js 2>/dev/null | head -3)
    [ "$found" = 1 ] || { say "FAIL  [32w_chunks] no chunk holding $mk in dist"; ok=1; }
  done
  body="$(timeout 60 curl -sL --max-redirs 5 "$SITE/about?ks_ship=$STAMP-33")"
  if grep -q 'data-testid="about-gov-sources"' <<<"$body"; then say "PASS  [33_about] the not-a-government-service section is live"; else say "FAIL  [33_about] /about"; ok=1; fi
  check_db_gate || ok=1
  return $ok
}
say "== 4. deploy"
say "+ ${DEPLOY[*]}   > $EV/deploy-$STAMP.log"
say "== 5. wait until $SITE/ serves the new main chunk (max 5 min)"
say "== 6. prod gates (read-only; the verifier refuses any POST/sign-up on production). The 'data' gate (the green strip must show a rupee price within 30 s of loading) is the REAL test of the new price code: the static HTML no longer holds any price, so a broken price read can no longer hide behind baked-in prices."
say "+ ${GATES[*]}"
say "+ GET $SITE{$(IFS=,; echo "${ROUTES_10F[*]}")} -> 200 + new main chunk   (read-only, redirects followed)"
say "+ (23) GET /, /msp, /msp/chana -> none of ${STALE_FORBIDDEN[*]}; / has ticker-placeholder, /msp and /msp/chana have snapshot-placeholder; the strings chunk holds the new labels; the main chunk is not the previous one; /api/otp/config is the same as before"
say "+ GET / -> '$HOME_MARKER' + the 10F hero markers, none of the removed 10D ones; GET /msp -> '$BADGE_MARKER'; GET badge chunk; GET guide chunks -> 200 + '$GUIDE_MARKER'; GET sign-up chunk -> 200 + '$SIGNUP_MARKER'   (read-only)"
say "+ curl -sI $SITE/ -> Content-Security-Policy img-src contains $PROD_IMG_HOST; its media-src contains data:   (17B CSP, unchanged)"
say "+ GET the chunk(s) holding $LINK_MARKER (admin link) and $WX_MARKER (rain banner) -> 200 + marker   (17B regression, read-only)"
say "+ GET chunk(s) calling '$OTP_MARKER' -> 200 + marker; node scripts/batch11a/prod-probes.mjs live $SITE   (GET /api/otp/config -> JSON; POST /api/otp/send {phone:'123'} -> 400 invalid_phone; no SMS); then /api/otp/config must equal the pre-deploy switches (otp_required=true session_enforced=false); GET / and /about -> the channel link with rel=noopener noreferrer"
say "+ GET the AdminMorning chunk(s) -> 200 + $MORNING_MARKER + $VOICE_MARKER + $SHAREV_MARKER and NOT $OLDSHARE_MARKER; GET /sitemap.xml and /sitemap-pages.xml -> no $MORNING_ROUTE; GET $MORNING_ROUTE -> no admin content in the HTML; (19) GET each of the eight /pashupalan pages -> 200 + FAQPage + Hindi text, and /sitemap-pages.xml lists them; (17F) GET /install -> 200 + FAQPage; GET /images/install-qr.svg -> 200 svg; /sitemap-pages.xml lists /install; the strip chunk has flex-nowrap; the 17E admin button string is still in the chunk   (read-only)"
say "== 7. on any failure (a failed gate after the deploy rolls back by itself): bash scripts/rollback-prod-32w.sh $BEFORE_ID"
if [ "$DRY" = 1 ]; then
  say "+ (read-only check that the rollback path works)"
  bash scripts/rollback-prod-32w.sh --dry-run "$BEFORE_ID" | sed 's/^/    [rollback dry-run] /'
  RBD="${PIPESTATUS[0]}"
  [ "$RBD" = 0 ] || stop "the rollback dry run failed (exit $RBD) — the automatic rollback would not work"
  NOTE=""
  if [ ${#PENDING[@]} -gt 0 ]; then
    NOTE="
Pending before the real run (a real run stops until these are done):"
    for p in "${PENDING[@]}"; do NOTE="$NOTE
  - $p"; done
  fi
  loud "A real run would ship $(git rev-parse --short HEAD) to $SITE,
replacing deployment $BEFORE_ID (source $BEFORE_SRC; ${LIVE_IS:-NOT an expected deployment}).
Undo after a ship:  bash scripts/rollback-prod-32w.sh $BEFORE_ID
Nothing was changed.$NOTE"
  SUFFIX=""; [ ${#PENDING[@]} -eq 0 ] || SUFFIX=" (${#PENDING[@]} pending)"
  say "DRY RUN OK$SUFFIX"
  exit 0
fi

say "== 4a. everything passed: publish this code to main (git push origin HEAD:main), then deploy"
timeout 120 git push origin "$HEAD_SHA:refs/heads/main" > "$EV/push-$STAMP.log" 2>&1 || stop "could not publish the code to main (see $EV/push-$STAMP.log)"
FAIL=""
"${DEPLOY[@]}" > "$EV/deploy-$STAMP.log" 2>&1 || FAIL="wrangler deploy failed (see $EV/deploy-$STAMP.log)"
AFTER_ID=""
if [ -z "$FAIL" ]; then
  for i in $(seq 1 30); do
    LIVE_MAIN="$(timeout 60 curl -s "$SITE/?ks_ship=$STAMP-$i" | grep -o '/assets/index-[A-Za-z0-9_-]*\.js' | head -1)"
    [ "$LIVE_MAIN" = "$NEW_MAIN" ] && break
    sleep 10
  done
  AFTER_ID="$(api GET "" | jget 'j.result.canonical_deployment.id')"
  say "live now: deployment $AFTER_ID, main chunk $LIVE_MAIN"
  echo "deployment_id=$AFTER_ID" > "$EV/prod-deployment-after.txt"
  [ "$LIVE_MAIN" = "$NEW_MAIN" ] || FAIL="the site does not serve the new build after 5 min (live $LIVE_MAIN, expected $NEW_MAIN)"
fi
if [ -z "$FAIL" ]; then
  "${GATES[@]}" 2>&1 | tee "$EV/prod-gates-$STAMP.txt"
  [ "${PIPESTATUS[0]}" = 0 ] || FAIL="a prod gate failed (see $EV/prod-gates-$STAMP.txt)"
fi
if [ -z "$FAIL" ]; then
  check_routes_10g 2>&1 | tee -a "$EV/prod-gates-$STAMP.txt"
  [ "${PIPESTATUS[0]}" = 0 ] || FAIL="a Batch 30 (e-mail registration, Make admin) / 29 (KVK tab) / 23 (price strip, static HTML, labels) / 22 (Mitra) / 19 / 17 / 15A / 14A / 11A / 10 route, marker, OTP function, admin function, history table, database function or CSP check failed (see $EV/prod-gates-$STAMP.txt)"
fi

if [ -z "$FAIL" ]; then
  loud "SHIP OK: kissansahyog.com now runs $(git rev-parse --short HEAD) (deployment $AFTER_ID).
All read-only prod gates passed. Report: $EV/prod-gates-$STAMP.txt
Previous deployment (rollback target): $BEFORE_ID ($LIVE_IS)
The auth switches are exactly as before (otp_required=true, session_enforced=false); this ship never touches them.
NEXT: tell Claude it is live.
If anything looks wrong later:  bash scripts/rollback-prod-32w.sh $BEFORE_ID"
  exit 0
fi

loud "SHIP FAILED: $FAIL
ROLLING BACK AUTOMATICALLY to deployment $BEFORE_ID (source $BEFORE_SRC)…"
bash scripts/rollback-prod-32w.sh "$BEFORE_ID"
RB=$?
if [ $RB -eq 0 ]; then
  loud "RESULT: the new version was NOT kept. kissansahyog.com is back on the previous version ($BEFORE_ID) and its page check passed.
Why it failed: $FAIL"
else
  loud "RESULT: SHIP FAILED AND THE AUTOMATIC ROLLBACK DID NOT CONFIRM (exit $RB).
Do this now: Cloudflare dashboard -> Workers & Pages -> $PROJECT -> Deployments -> $BEFORE_ID -> Rollback.
Why the ship failed: $FAIL"
fi
exit 1
