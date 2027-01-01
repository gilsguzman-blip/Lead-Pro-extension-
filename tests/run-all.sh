#!/usr/bin/env bash
# Runs every suite against the CURRENT shipped files. Args differ per suite, so they are named
# here rather than guessed. Exits non-zero if any suite fails.
#
# Usage: tests/run-all.sh [proxy.js] [reporter.js]
set -uo pipefail
cd "$(dirname "$0")/.."

DEV=builds/dev/popup.js
COMM=builds/commercial/popup.js
PROXY=${1:-worker/cloudflare-worker-v7.96.js}
REPORTER=${2:-worker/leadpro-reporter-v1.29.js}
DASH=$(ls dashboard*.html dashboard/*.html 2>/dev/null | head -1)

declare -a FAILED=()
TOTAL_PASS=0
TOTAL_FAIL=0

run() {
  local name=$1; shift
  local out
  out=$(node "tests/$name" "$@" 2>&1)
  local rc=$?
  local p f
  p=$(grep -c '^  ok   ' <<<"$out")
  f=$(grep -c '^  FAIL ' <<<"$out")
  TOTAL_PASS=$((TOTAL_PASS + p))
  TOTAL_FAIL=$((TOTAL_FAIL + f))
  # (v9.7.597) A SUITE THAT PRINTS NOTHING IS NOT A PASSING SUITE. A non-zero rc already caught
  # the common case, but a suite that exits 0 having asserted nothing — a bad slice that matched
  # empty, a guard that returned early, an argument list it silently ignored — was scored as green
  # and added 0 to the totals. That is the same misreading that cost four wrong non-vacuity results
  # this week, in the place where it would be least visible.
  if [ $((p + f)) -eq 0 ]; then
    FAILED+=("$name")
    printf '  FAIL  %-36s   NO ASSERTIONS RAN (rc=%d) — suite did not execute\n' "$name" "$rc"
    head -12 <<<"$out" | sed 's/^/        /'
  elif [ $rc -ne 0 ] || [ "$f" -ne 0 ]; then
    FAILED+=("$name")
    printf '  FAIL  %-36s %3d ok  %3d failed\n' "$name" "$p" "$f"
    grep -A3 '^  FAIL ' <<<"$out" | head -40
  else
    printf '  ok    %-36s %3d assertions\n' "$name" "$p"
  fi
}

echo
echo "build integrity (manifests + popup headers):"
run build-integrity.test.js builds/dev builds/commercial

echo
echo "extension suites (dev + commercial, both must agree):"
for t in amp-banner arc-bound bereavement delivery-match arc-relevancy commit-comprehension crm-entry-walk \
         decline-attribution distance-zip feedback-copy feedback-flush fences-fallback \
         lp-command-coverage observer-wiring off-franchise pivot \
         dr-session first-touch-register sched-attribution spouse-attribution fact-comprehension cadence arc-state stalled-phase edge-bypass value-fact-diag on-premise-authorship sched-scan-depth transcript-cutoff tapback-anchor anchor-authorship reply-vs-inquiry close-out-floor own-words-topics close-out-eligibility customer-facing-hygiene consent-and-stock declined-alternative phone-directory vm-lead-scope inventory-freshness authoritative-phase scrub-diacritics distance-appt-gate open-thread-resolver feedback-scenario-label feedback-onscreen pivot-stock first-human-touch stock-color bot-authorship bot-visit-angle sms-opener sms-hook-order sms-refine pause-supersession color-ask friction-state concern-scope voi-family lead-boundary powertrain incentive-expiry note-meta neg-supersession stalled-recent-reply quote-chain arc-first variant-token brief-fence arc-admit fact-arbitration arc-dedupe diag-honesty routing-header source-name tool-field-data appointment-hours price-concern census feedback-pair audi-persona msg-age-label \
         message-constraints regen-variance-diag voi-conflict-directive refine-prohibitions regen-variance sms-optout-evidence first-reach-incentive stock-source step2-697 prompt-hygiene-698 cadence-calendar-699 step4-699 step5-700 stalled-rung-702 rung2-examples-704 log241-705 fallback-notice-706 bounce-707 sold-708 log243-709 log244-710 inventory-711 log245-712 kbb-variants-713 own-vehicle-715 chat-voi-716 all-hybrid-717 honda-trims-718 model-facts-719 imx-noappt-720 named-model-725 incentive-hold-726 appt-booked-727 draft-scope-728 inbound-call-729 name-bracket-732 imx-newoffer-733 otd-sent-734 stale-thread-735 quiet-customer-736 quiet-sweep-737 concierge-refine-738 used-offbrand-739 dump-all-740 color-settled-741 voi-swap-742 quoted-color-743 email-expand-744 price-pushback-745 inv-grab-fresh-746 color-phrase-747 chip-counter-748 grab-window-749 owned-model-750 vinsolutions-active-751 appt-wiring-752 closeout-refine-753 feedback-1002-755 opener-nickname-756 review-1003-757 payment-target-759 open-questions-760 lead-start-762 durations-764 kbb-form-765 lp-superseded-767 showroom-novehicle-768 showroom-769 cosigner-770 store-group-771 our-store-first-772 previsit-rewrite-773 come-back-774 missed-appt-775 visit-dump-776 chip-move-777 miss-refine-778 email-field-779 winner-780 sold-pivot-781 comp-rank-782 offer-refine-783 stuck-leads-784 has-rep-785 imx-link-786 clickgo-787 counter-order-788 what-we-have-789 what-we-have-790 stop-pause-791 call-first-792 stop-text-793 current-arc-794 arrival-time-795 new-lead-clock-796 drivetrain-797 hold-quiet-798 model-year-799 mastermind-offer-800 mastermind-pick-801 remote-visit-802 fullpath-803 call-wants-804 us-spelling-804 chat-words-805 transport-interior-806 keyinfo-amp-807 payload-808 payload-809 call-keyinfo-810 call-refine-811 cdp-812 lease-intent-813 lease-timing-814 stop-restate-815 pitch-out-816 pitch-follow-817 quote-out-818 question-source-819 pitch-context-820 bare-question-821 ship-ask-822 offer-yes-823 ship-send-824 teammate-825 exchange-826 regen-room-827 call-note-schedule-828 notes-about-them-829 newest-note-830 visit-kept-831 fullpath-sms-832 call-contact-833 same-model-834 click-path-835 click-path-836 click-path-837 click-path-838 otd-creditapp-839 clickgo-840 translate-841 house-guard-842 showroom-source-843 visit-question-844 powertrain-845 render-checks-846 visit-radius-847 names-pages-848 stepback-849 console-privacy-850 probes-parallel-851 optout-exit-852 payload-history-853 lead-age-854 internal-exit-855 inventory-status-856 b2-replay-tool day-lock-orphan-857 quiet-voi-858 first-reach-859 first-reach-860 owed-asks-861 chip-feed-numbers-862 sold-target-crossshop-863 call-timeline-trade-864 chip-color-firsttouch-865 openers-cutoff-kia-866 offer-asked-867 batch-ab-868 cutoff-offer-tundra-869 chip-feedback-equity-871 trim-spellings-872 times-trims-hours-873 decline-scope-hours-874 b2-hours-875 dr1-876 message-about-877 phone-since-878 past-time-879 total-loss-880 audi-sold-881 records-sent-882 managers-883 rewrite-sent-884 addappt-video-885 zip-not-price-886 quote-cut-short-887 english-draft-888 first-reach-out-889 four-fixes-890 three-fixes-891 give-before-892 give-and-ask-893 holidays-894 early-close-895 concrete-initial-896 form-comment-light-invite-897 old-lead-color-898 not-until-later-899 sold-filter-900 chat-email-901 stepback-warmth-902 drivetrain-903 warm-invite-904 drive-power-905 engine-trans-906 trade-sig-907 unasked-pt-908 strategy-narration-909 guard-floor-910 shared-used-911 inbound-turns-912 appt-noveh-913 warm-stall-dup-914 still-lastq-915 form-drive-916 own-pinned-917 rewrite-facts-918 opener-credit-919 shorter-920 fullpath-offer-921 sold-log-922 sold-pivot-923 live-reply-924 sold-times-925 next-day-email-926 unconfirmed-times-927 feedback-scrub-928 trim-turbo-929 clickgo-page-930 feed-color-931 buying-band-932 nameplate-933 warm-not-here-934 five-fixes-935 lead-words-936 count-year-937 delivery-ask-938 file-question-939 holiday-week-940 model-year-january-941 new-or-used-942 certified-943 far-appt-offer-944 five-fixes-945 four-fixes-946 close-out-947 on-its-way-948 four-fixes-949 delivered-off-list-950 color-and-instead-951 waiting-and-booked-952 scaffold-leak sold-scan splitframe-lead state-validity trade-attribution \
         trade-delivery verbal-commit; do
  [ -f "tests/$t.test.js" ] && run "$t.test.js" "$DEV" "$COMM"
done

echo
echo "cross-surface suites (extension + worker + reporter):"
run commit-persistence.test.js "$DEV" "$COMM" "$PROXY" "$REPORTER"
run note-types.test.js         "$DEV" "$COMM" "$PROXY" "$REPORTER"
# safe-fallback-contract asserts on the PROXY as well as the extension — it belongs here,
# not in the extension-only loop, where it silently tested whatever its default pointed at.
run safe-fallback-contract.test.js "$DEV" "$COMM" "$PROXY"
run regen-effort.test.js          "$DEV" "$COMM" "$PROXY"

echo
echo "worker / reporter suites:"
run probe-label.test.js              "$PROXY"
run valuefact-freshness.test.js      "$PROXY"
run live-check.test.js
run datatool-integrity.test.js
run datatool-trim-cash.test.js
run datatool-honda-trim.test.js
run datatool-expiry-m5.test.js
run datatool-nov26.test.js
run datatool-kia-nov26.test.js
run incentive-year-capture.test.js
run regen-guard.test.js              "$PROXY"
run worker-smoke.test.js             "$PROXY"
run worker-aggregate.test.js         "$PROXY"
run worker-v777.test.js              "$PROXY" worker/cloudflare-worker-v7.76.js
run worker-v778.test.js              "$PROXY"
run worker-v779.test.js              "$PROXY"
run worker-v780.test.js              "$PROXY"
run worker-v781.test.js              "$PROXY" "$DEV" "$COMM"
run worker-v782.test.js              "$PROXY"
run worker-v783.test.js              "$PROXY"
run worker-v784.test.js              "$PROXY"
run worker-v785.test.js              "$PROXY"
run worker-v786.test.js              "$PROXY"
run worker-v787.test.js              "$PROXY" "$REPORTER"
run worker-v788.test.js              "$PROXY"
run worker-v789.test.js              "$PROXY"
run worker-v790.test.js              "$PROXY"
run worker-v791.test.js              "$PROXY"
run worker-v793.test.js              "$PROXY"
run worker-v794.test.js              "$PROXY"
run worker-v795.test.js              "$PROXY"
run carcheck-usage.test.js         "$PROXY" carcheck/index.html carcheck/usage.html
run dashboard-explicit-down.test.js  "$PROXY"
run feedback-export-join.test.js     "$PROXY"
run degenerate-samples.test.js       "$PROXY"
run cache-ceiling.test.js            "$REPORTER"
run reporter-feedback.test.js        "$REPORTER"
run reporter-leadlink.test.js        "$REPORTER"
run reporter-ct-failures.test.js     "$REPORTER"
run reporter-fail-reasons.test.js    "$REPORTER"
run reporter-v125.test.js           "$REPORTER"
run reporter-v126.test.js           "$REPORTER" "$PROXY"
run reporter-v127.test.js           "$REPORTER"
run reporter-v128.test.js           "$REPORTER"
run reporter-v129.test.js           "$REPORTER"
[ -n "${DASH:-}" ] && run dashboard-render.test.js "$DASH" "$PROXY"
[ -n "${DASH:-}" ] && run dashboard-version.test.js "$DASH"
[ -n "${DASH:-}" ] && run dashboard-range-v17.test.js "$DASH"
[ -n "${DASH:-}" ] && run dashboard-key-v18.test.js "$DASH"
[ -n "${DASH:-}" ] && run dashboard-agents-v19.test.js "$DASH"
[ -n "${DASH:-}" ] && run dashboard-agents-v110.test.js "$DASH"
[ -n "${DASH:-}" ] && run dashboard-quality-v111.test.js "$DASH" "$PROXY"
[ -n "${DASH:-}" ] && run dashboard-join-v112.test.js "$DASH"
run feedback-gatherer-v15.test.js tools/feedback-gatherer/index.html
run feedback-gatherer-v16.test.js tools/feedback-gatherer/index.html
run record-first-tools.test.js
run lotage-core.test.js
run lotage-core.test.js carcheck/src/lot-core.js
run app-separation.test.js
run vauto-gmail-feed.test.js
run visit-log-feed.test.js

echo
echo "───────────────────────────────────────────────────────────"
printf 'TOTAL: %d assertions passed, %d failed\n' "$TOTAL_PASS" "$TOTAL_FAIL"
if [ ${#FAILED[@]} -ne 0 ]; then
  echo "FAILING SUITES: ${FAILED[*]}"
  exit 1
fi
echo "all suites green"
