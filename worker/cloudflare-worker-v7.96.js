/**
 * v7.96: /ccusage -- CAR CHECK USAGE, COUNTED WITHOUT NAMES. Worker; Car Check v2.10 and its usage page ship beside it.
 *   Owner, 12/30: "build the usage counter without names with the dashboard to view the usage".
 *   POST /ccusage (no key: Car Check has no logins). Car Check sends one small summary when a session ends (the page is
 *   hidden or closed): a random device id that the browser made up (no name, no license, nothing typed), phone or computer,
 *   the app version, and counts -- opens, searches, stock/VIN lookups, model taps, filter taps, the answers shown (available,
 *   sold, pending, ...) and searches per store. Never a search's text, a stock number, a VIN or a customer. Every field is
 *   checked against a fixed list and every count capped (500); anything else is dropped. The summary is kept as KV metadata on
 *   an empty LEADPRO_REGISTRY key, ccu:<Central day>:<time><random>, for 400 days, so the report lists keys and reads no values.
 *   GET /ccusage/report?days=N (1-90, default 30): director key, as for /perf. Adds the sessions up per Central day: devices,
 *   sessions, every count, stores, answers, phone vs computer, the hour of day, app versions. An older Car Check sends nothing
 *   and the extension never calls either route, so either can deploy first.
 *
 *   Covered by tests/carcheck-usage.test.js. v7.95 fails it. Builds on v7.95.
 */
/**
 * v7.95: /gubagoo -- WHAT A CLICK & GO SHOPPER ACTUALLY DID. Worker; extension 9.7.930 ships beside it and is the only caller.
 *   Owner, 12/16: "can it follow the link and check what was done? There is no login needed for that link" ... "Build 930 and v7.95".
 *   Honda Lafayette lead 3130511313 (12/15, source "Gubagoo - Drs"): the VinSolutions note reads "Lead Type: Gubagoo Dynamic Credit
 *   App" and visitor counts, nothing else, and the extension (since 9.7.649) took the lead type for a submitted credit application:
 *   both drafts said "your Click & Go application" and "with your application already in". The owner opened the note's "Click for
 *   Lead Info" link (https://dealer.gubagoo.com/l/<token>, no login) -- nothing had been filled out. That page is Gubagoo's lead
 *   notice as a web page: plain HTML, no scripts. A Virtual Retailing deal carries a "Deal notes" block with the steps (the same
 *   lines the VinSolutions note carries: "Dropped off on ... page", "Payment: $.../month", "Credit App: Not Started",
 *   "Trade-In Vehicle: ..."); a lead whose shopper did nothing has no "Deal notes" block at all.
 *   GET /gubagoo?u=<url>: only https, the exact host dealer.gubagoo.com, the path /l/<token> (16-300 of A-Z a-z 0-9 + / = _ -), no
 *   query, fragment, port or credentials; fetched with redirects refused and a 6 s timeout. A page that is not a Gubagoo lead notice
 *   (its <title> does not end "Lead #<number>") answers ok:false -- an expired or error page is never read as "no steps". The page is
 *   never returned. parseGubagooLead answers: leadType (from the title), dealNotes (whether the block is there), creditApp
 *   ('submitted' | 'started' | 'not_started' | 'unrecognized' | null when no line), payment, trade, completed, droppedOff, and the
 *   section headings. No name, phone, email, address, figure, VIN or link leaves the worker, and nothing is logged.
 *   TESTS: worker-v795 (new -- the shipped handler and parser against placeholder pages; refused hosts, paths and redirects).
 *   DEPLOY: this file to leadpro-proxy, before or with extension 9.7.930 (an older worker answers /gubagoo with its 404 path and the
 *   extension reads the VinSolutions note alone, as 9.7.930 does whenever the page cannot be read). No auth or key change.
 *
 * v7.94: THE EMERGENCY TIER AND THE PHONE-ASK CLASSIFIER MOVE TO gpt-5.4-mini -- OPENAI SHUTS gpt-4.1-mini DOWN ON 1/14/2027.
 *   Worker only; the extension, reporter v1.28 and the dashboard are unchanged. Gil, 12/13: "Build v7.94 with gpt-5.4-mini".
 *   OpenAI's deprecations page lists gpt-4.1-mini for shutdown on Jan 14, 2027 (notice 10/14/2026). Both of its jobs here
 *   would fail that day: the emergency tier with auth_model on every call (not fatal, so a draft the first two tiers could not
 *   write would get SAFE_FALLBACK), and the classifier with CLASSIFY FAILED, which counts as no flag (v7.77) -- the 10/23
 *   gpt-4.1-nano shape, when drafts with a phone on file shipped unchecked until v7.89.
 *   WHY gpt-5.4-mini. OpenAI's named replacement is gpt-6-luna, already the primary: as the emergency tier it would be the
 *   first tier again. gpt-5.4-nano, the emergency tier through v7.86, shuts down 4/1/2027. gpt-5-nano is gone (12/11) and
 *   gpt-5-mini is being retired. gpt-5.4-mini has no API shutdown announced. Cost is not the deciding factor: the emergency
 *   tier answered 3 of 694 drafts on 10/8, the worst day on record, and the classifier now runs only for extensions older
 *   than 9.7.878 (phoneAskCheck: 'render', v7.93).
 *   (1) MODEL_CASCADE emergency: gpt-4.1-mini -> gpt-5.4-mini, gpt5: true (reasoning_effort and verbosity are sent), no
 *   temperature, 3500 tokens, timeout cap 8000, cacheBreakpoints OFF (prompt_cache_retention, a plain system string with the
 *   sentinel stripped) -- the 5.4-nano row's shape, which this tier answered on through v7.86. NEW: fixedEffort 'none'. The
 *   tier loop sends it in place of whatever the caller asked for (a regen's 'high', a probe's 'none', or nothing, which
 *   resolveEffort would turn into REASONING_EFFORT 'low'), logs [EFFORT] ... (tier fixedEffort, v7.94) when it differs, and
 *   the perf: row's effort is 'none'. v7.87 left 5.4-nano because a reasoning model can spend its whole completion budget
 *   thinking and return nothing (the v7.30/W2 shape); at 'none' it does no thinking. The primary and fallback are unchanged.
 *   (2) CLASSIFIER_MODEL: gpt-4.1-mini -> gpt-5.4-mini, with reasoning_effort 'none' in place of temperature 0 (the cascade
 *   never sends a temperature to a GPT-5 model either) and CLASSIFIER_MAX_TOKENS 4 -> 16, so a one-word answer never lands
 *   at the cap. Prompt, timeout, prompt_cache_retention and the yes / no / failed states are unchanged.
 *   WHAT IT GIVES UP, plainly: v7.87's emergency tier was a non-reasoning model outside the GPT-5/6 family. gpt-5.4-mini is
 *   neither; fixedEffort 'none' takes the place of the first, and it is still a separate model with its own rate limit. An
 *   OpenAI-wide outage takes all three tiers down, as it always has.
 *   NOT VERIFIED FROM HERE: that this OpenAI project can call gpt-5.4-mini (pick it in the Playground before deploying). If
 *   it cannot, the emergency call fails with auth_model (not fatal) and CLASSIFY FAILED shows on the worker log.
 *   NOT CHANGED: licensing, keys and REQUIRE_LICENSE (owner). TO REVERT before 1/14: the emergency row, CLASSIFIER_MODEL and
 *   the classifier body back to v7.93's lines; gpt-4.1-mini's TIER_EFFORTS entry is kept for that.
 *   TESTS: worker-v794 (new, 21 -- the shipped handler and classifyPhoneAsk with the model API stubbed; v7.93 fails 12, its 9
 *   controls pass); worker-v778, worker-v779, worker-v787, worker-v789 and safe-fallback-contract follow the new emergency
 *   tier and classifier. VERIFIED: run-all 372 suites green, 12,086 assertions, 0 failed. DEPLOY: this file to leadpro-proxy.
 *
 * v7.93: THE PROXY BATCH -- AUDIT #2 PF-6, PF-2 STEP 2 AND L-10. Owner, 11/17: "go with C, build the proxy batch". Ships with
 *   extension 9.7.878; either can deploy first. Reporter v1.26, dashboard v1.12 and the gatherer unchanged.
 *   (1) PF-6: A DRAFT THE PANEL CHECKS IS NOT HELD FOR THE CLASSIFIER. v7.92's classifyMs measured what the phone-ask classifier
 *   costs: a median 641-678 ms on every draft with a phone on file (P95 about a second; reporter 11/13-11/14), for 0 flags in 377
 *   drafts. Extension 9.7.878 checks its own draft at render (the prompt's "Customer Phone:" line and the draft are both in the
 *   panel) and sends phoneAskCheck: 'render'. Such a draft skips the classifier: CLASSIFY skipped (the extension checks at render),
 *   perf classifier 'skipped'. A request without the field -- an older extension -- is classified and regenerated exactly as before.
 *   (2) PF-2 STEP 2: GET /inventory and GET /valuefact carry a version (a hash of the exact response body) and answer
 *   {ok:true, unchanged:true, version} when ?since= names it, so a grab no longer pulls a store's whole feed (one is 132k chars) to
 *   learn it has not changed. Without since= the response is v7.92's with "version" added; clients that do not read it are unaffected.
 *   (3) L-10: perf: and degen: rows are also written as their key's KV metadata when they fit (1,000 bytes), and /perf, /agents,
 *   /feedback/range's perf join and /degenerate take a listed key's row from its metadata, falling back to a get for older rows and
 *   rows too large. About 5,000 perf rows a day were one KV get each per read. Feedback rows (drafts, meta) do not fit and are read
 *   as before.
 *   NOT CHANGED: licensing, keys and REQUIRE_LICENSE (owner); the gpt-4.1-mini retirement (L-9, owner: skip for now) -- an older
 *   extension still reaches the classifier.
 *
 * v7.92: HOW LONG THE CLASSIFIER HOLDS A DRAFT. Worker only, log only; extension 9.7.868 and reporter v1.26 ship beside it, any
 *   order. Audit #2 PF-6 / MS-1.5: after the primary answers, a draft with a phone on file waits for two gpt-4.1-mini calls (the
 *   phone-ask classifier, text and email in parallel); on 11/9 it ran on 302 drafts and flagged 2, and its time was never logged.
 *   The FINAL line now ends with classifyMs=<ms> when the classifier ran (absent when it did not). Nothing else changes: the
 *   reporter's FINAL pattern reads the start of the line, so an older reporter is unaffected. Covered by tests/reporter-v126.test.js
 *   (the line as written) and the existing worker suites.
 *
 * v7.91: A SHORT TRANSLATION IS NOT AN "EMPTY RESPONSE". Worker only; extension 9.7.842 ships beside it (any 9.7.x works).
 *   10/30, 11:16-11:19 CT: three requests failed at every tier with 'Empty response (finish=stop)' -- gpt-4.1-mini in 624-968 ms --
 *   and served SAFE_FALLBACK. Each was the extension's Spanish translation of a TEXT (draft contract, tokens=3000, the translate
 *   button's own setting): its reply is {"translation":"..."} and a translated text is under the 150-character floor written for a
 *   three-field draft. The extension kept the English and said "Translated!" (9.7.841 now says it did not). One was from an agent's
 *   9.7.840 install. The same exemption v7.88 gave the SMS rewrite: a request whose system prompt carries TRANSLATE_MARKER (the
 *   translate call's own opening, "You are a professional automotive BDC translator") passes the floor when its reply is a JSON
 *   object with a non-empty string "translation". Every other draft keeps the floor, and a translation reply with no translation
 *   field still fails it.
 *   TESTS: worker-v791 (new -- the shipped handler with the model API stubbed). DEPLOY: this file to leadpro-proxy.
 *
 * v7.90: /clickpath -- WHAT A WEBSITE SHOPPER WAS LOOKING AT WHEN THEY ASKED. Worker; extension 9.7.835 ships beside it and is
 *   the only caller. Honda Lafayette lead 2106212974 (10/27): a Contact Us form whose only words are "still on the lot?", a lead
 *   vehicle of "2026 Honda Any/All (Used)", and three of our emails asking him to send the model or a link. The lead's received
 *   note carries a Dealer eProcess "Click Path" link (https://<store site>/resrc/leadinfo/clickpath/<lead no>), a page that opens
 *   without a login and lists the shopper's sessions on the store's site: Homepage -> New Honda Accord Sedan (a search page) ->
 *   Contact Us -> Lead Submitted - <that lead no>. The extension cannot fetch the store's site (its host permissions are
 *   VinSolutions, Cox and this worker), so this reads it.
 *   GET /clickpath?u=<url>: only https, a plain www.<name>.com host, the exact path /resrc/leadinfo/clickpath/<5-12 digits>, no
 *   query, port or credentials; fetched with redirects refused and a 6 s timeout. The page is never returned: parseClickPath
 *   gives each session's date, time range, the lead numbers it submitted, whether it is the one for this lead (current), the
 *   pages (search results / vehicle details / other, title, path, time on page) and the vehicles they name -- a vehicle details
 *   page as a unit with its stock number, a search page as a model. Last 12 sessions.
 *   The gpt-4.1-mini retirement (emergency tier and classifier, Jan 14) is NOT in this version; it needs a replacement model
 *   confirmed on the account.
 *   TESTS: worker-v790 (new -- the shipped handler and parser against a placeholder click-path page; refused hosts, paths and
 *   redirects). DEPLOY: this file to leadpro-proxy, before or with extension 9.7.835 (an older worker answers /clickpath with
 *   its 404 path and the extension carries on without it).
 *
 * v7.89: THE PHONE-ASK CLASSIFIER MOVES TO gpt-4.1-mini -- OPENAI STOPPED SERVING gpt-4.1-nano. Worker only; extension 9.7.822,
 *   reporter v1.24 and dashboard unchanged.
 *   The 10/24 daily report: CLASSIFY 125 of 129 'sms=FAILED email=FAILED' (10/22: 287 'sms=NO email=NO'); the extension's 10/23
 *   log already read 'classify: sms=FAILED email=FAILED'. The worker's own log, 10/24 19:54-21:59 UTC: 'CLASSIFY FAILED sms=HTTP 404
 *   email=HTTP 404' on 40 of 41 classified drafts -- the model is gone from this account, and since v7.77 a failure is logged and
 *   treated as no flag, so every draft shipped unchecked and the regen rate fell to 0.0%. CLASSIFIER_MODEL is now gpt-4.1-mini, the
 *   emergency tier's model since v7.87 and live on this account: the same non-reasoning call shape (temperature, max_completion_tokens 4,
 *   prompt_cache_retention), so nothing else in classifyPhoneAsk changes. Cost: a ~120-token prompt and a 1-token answer per field.
 *   TESTS: worker-v789 (new, 3 -- the shipped classifyPhoneAsk with the API stubbed as the account now answers: nano 404, mini a
 *   verdict; v7.88 fails 2 of 3). worker-v779 and worker-v788 tell the classifier call apart by its prompt, now that it shares a model
 *   with the emergency tier. VERIFIED: run-all 257 suites green, 8,840 assertions, 0 failed. DEPLOY: this file to leadpro-proxy.
 *
 * v7.88: A SHORT TEXT FROM THE SMS REWRITE IS NOT AN EMPTY RESPONSE. Worker only; extension 9.7.779 ships beside it (its
 *   own change: the email-field wording); reporter v1.24 and dashboard unchanged.
 *   The first day of v7.87's failure reasons (10/8, reporter v1.24 and /degenerate): 42 tier failures, not one with an
 *   HTTP status -- no rate limit, no 5xx. Matched to perf: rows by time, the split is exact: all 23 "empty" were the
 *   SMS rewrite pass, all 15 "degenerate" were full drafts (GPT-6 Luna abandoning the email field), 4 timeouts.
 *   The rewrite answers {"sms":"..."} and nothing else. MIN_CONTENT_CHARS (150) is a floor for a THREE-FIELD draft, and
 *   it was applied to that one field: this week's short come-back texts ("<name>, would you still like to come in? Just
 *   reply yes or no ...") put the whole reply at or under 150, so a correct answer was thrown away at every tier -- the
 *   8/21 fact-probe defect (v7.58) again, on another short contract. Rewrite fallbacks ran 1.4-2.6% a day through 10/7
 *   and 5.9% on 10/8, and both of the day's exhausted requests (13:08, 14:54) were rewrites the extension then dropped
 *   for its first pass. Now: a request whose system prompt carries SMS_REFINE_MARKER passes the floor when its reply
 *   parses to an object whose "sms" is a string of at least REFINE_MIN_SMS_CHARS (20) after trimming. Everything after
 *   the floor (JSON, degenerate field) is unchanged, and a full draft keeps 150.
 *   The day's 15 "degenerate" rejections (GPT-6 Luna writing "email" as "subject" / "subject omitted" / "{") are a prompt
 *   wording gap, fixed in extension 9.7.779, not here: the guard caught all 15 and the fallback tier rescued them.
 *   TESTS: worker-v788 (new, 5 -- the shipped handler, model API stubbed: a short rewrite reply is served by the primary;
 *   an sms under 20 characters, a reply with no sms, and a full draft under 150 are still rejected; v7.87 fails 2, its 3
 *   controls pass). safe-fallback-contract's MIN_CONTENT_CHARS check allows exactly this exception.
 *   VERIFIED: run-all 212 suites green, 7,846 assertions, 0 failed. DEPLOY: this file to leadpro-proxy.
 *
 * v7.87: THE EMERGENCY TIER LEAVES THE REASONING MODELS, AND EVERY TIER FAILURE KEEPS ITS REASON. Worker + reporter v1.24;
 *   extension and dashboard unchanged. Gil, 10/8: "What's the best choice for non GPT 5 open Ai models so we can avoid the
 *   emergency failing also. We need a cheap competent model ... build v7.87 with both."
 *   10/8 /perf: 30 fallback + 3 emergency + 2 exhausted on 694 drafts (5.0%; reps alone 4.5%, the top of a 1.4-4.5% two-week
 *   range), 21 of 33 between 12 and 3 PM; at 13:08 and 14:54 all three tiers failed within seconds and the rep got
 *   SAFE_FALLBACK. Most PRIMARY failures took 1-3 s -- not our timeout -- and nothing durable said why.
 *   1  MODEL_CASCADE emergency: gpt-5.4-nano-2026-03-17 -> gpt-4.1-mini. NOT a reasoning model: it cannot spend its
 *      completion budget thinking and return nothing (the v7.30/W2 shape every current tier can hit), it takes no
 *      reasoning_effort or verbosity (gpt5:false, the path gpt-4.1-nano ran on through v7.77), and it is outside the
 *      GPT-5/6 family, with its own per-model rate limit -- the cross-family backstop v7.39 restored after 7/31 and v7.78
 *      gave up. Over gpt-4.1-nano: the draft prompt is now up to ~64k characters of rules and transcript, which nano
 *      follows poorly; mini follows long instruction-heavy prompts. tokens 2500 (no reasoning overhead; the JSON draft
 *      is ~400-700), temperature 0.3, timeout cap 8000, cacheBreakpoints OFF (prompt_cache_retention, as the gpt-4.1-nano
 *      classifier already sends). Same provider and project: an account-wide limit or an OpenAI outage still takes it down.
 *   2  WHY A TIER FAILED, ON THE perf: ROW. Each tier failure is appended to the row as fails[]: {tier, model, ms, status,
 *      kind}, kind from _lpFailKind -- rate_limit (429), server_5xx, bad_request (400), auth_model (401/403/404),
 *      http_other, timeout, degenerate, empty, truncated, unparseable, network, unknown. At most 4 per row; no message text.
 *      /perf tallies gain failKinds {kind: n} and failKindsByTier {tier: {kind: n}}. The FAIL log line is unchanged.
 *   Reporter v1.24 reads the same reason from the FAIL log line it already parses (model, status=, and the error after
 *   the arrow) and prints Model / Status / Reason columns and a count by reason.
 *   TESTS: worker-v787 (new, 13 -- the shipped handler with the model API stubbed: 429 -> 500 -> gpt-4.1-mini answers;
 *   timeout -> 400 -> 503 exhausted; /perf tallies; _lpFailKind against the reporter's copy; v7.86 fails 8 of 13), and
 *   reporter-fail-reasons (new, 7; reporter v1.23 fails 5). worker-v778, worker-v779 and safe-fallback-contract follow
 *   the new emergency tier. VERIFIED: run-all 210 suites green, 7,833 assertions, 0 failed.
 *   DEPLOY: this file to the proxy worker, worker/leadpro-reporter-v1.24.js to the reporter worker, either order. If the
 *   OpenAI project cannot use gpt-4.1-mini, the emergency call fails with reason auth_model (not fatal since v7.78).
 *
 * v7.86: A FINISHED DAY OF /feedback/range IS COMPUTED ONCE. Worker + dashboard v1.11. Gil, 10/8: "fix the 30 day view
 *   also." The Quality view's 30-day range is one /feedback/range call over a month of feedback rows and returns 500 at
 *   ~29 s (14 days: 5,015 rows in 15 s; 7 days: 2,805 in 14 s; one day: ~500 in 4.5 s). Dashboard v1.11 asks for one
 *   Central day per call and adds them up, as v1.10 does for /agents. Here: a from === to call for a day before Central
 *   today is stored under rangeday:v786:<date> (31-day TTL, to outlive the dashboard's 30-day range) the first
 *   time and served from there after; today is read live. Every other call is unchanged.
 *   VERIFIED ON LIVE DATA, 10/8: seven real single days (10/1-10/7) merged by the page's own code equal the real 7-day
 *   call exactly -- 2,805 sessions, 97% shipped / 93% first try, 149 / 1 thumbs, 74 no-copy, all 139 bucket rows,
 *   signals. Each day answered in 2-5 s against 10 s for the whole. TESTS: worker-v786 (5; v7.85 fails 2),
 *   dashboard-quality-v111 (6; the shipped handler's days merged by the page equal its whole range; v1.9 fails all 6).
 *   In Chromium a 30-day Quality view sent 30 one-day requests, never more than 4 in flight, and drew with no errors.
 *   run-all 204 suites green, 7,711 assertions, 0 failed.
 *
 * v7.85: /agents ONE DAY AT A TIME, AND A FINISHED DAY IS COMPUTED ONCE. Worker + dashboard v1.10. 10/8, the first
 *   live load of the Agents view at 14 days: HTTP 500. Measured from outside: one day of perf: rows is ~1,000 KV reads
 *   (4-7 s, fine); 14 days of feedback alone is 5,015 rows (15 s, fine); the 30-day Quality range ALREADY 500s at 29 s.
 *   A 14-day /agents call reads ~14,000 perf: rows plus ~5,000 feedback rows in one invocation -- past what one request
 *   can do. Now: the dashboard asks for one Central day per request (?date=, ~1,500 reads, the size /perf already
 *   serves), four at a time, and adds the days up itself. A day before Central today cannot change, so its result is
 *   stored under agentsday:v785:<date> (15-day TTL) the first time it is computed and served from there after; only
 *   today is read live. Each agent row gains the raw sums a client needs to add days correctly: regens, chips,
 *   draftMsCount (draft time is combined as a drafts-weighted average of daily medians) and leadIds (CRM lead
 *   locators, director-only, so leads are de-duplicated across days instead of summed). from/to still works for a
 *   short range; the dashboard no longer uses it.
 *   TESTS: worker-v785 (5, the shipped handler; v7.84 fails 3 of 5), dashboard-agents-v110 (11, the page's own merge
 *   and fan-out; v1.9 fails all 11). The page was rendered in Chromium: a 7-day view sent 7 one-day requests and drew
 *   with no errors. VERIFIED: run-all 202 suites green, 7,700 assertions, 0 failed.
 *
 * v7.84: PER-AGENT BREAKDOWN -- GET /agents. Worker + dashboard v1.9; extension and reporter unchanged. Either deploy
 *   order (the dashboard's Agents view says so plainly if the worker is older). Gil, 10/8: "what other information can I
 *   pull together from the agent's activity other than build?" The quality numbers (shipped, first-try, no-copy, regens,
 *   chips, thumbs) were tallied by store, persona and lead source only. One trap, found before writing it: feedback
 *   meta.agent is the LEAD'S BD Agent field from the CRM, not the person who pressed Generate -- a director testing on a
 *   rep's lead would be scored as that rep. The person is the LICENSE holder, which perf: rows carry since v7.83 under the
 *   same workerRequestId every feedback row has carried since v7.58. GET /agents?from=&to= (Central days, at most 14,
 *   because perf: rows live 14 days) joins them: each feedback row is credited to the license holder of the generation
 *   it rates; failing that, to `user` (below); failing that, to 'Unattributed', counted and shown, never guessed from
 *   meta.agent. Per agent: drafts generated, builds, active hours, pace, median draft time, failures/fallbacks (from
 *   perf), and from feedback the same buckets the rest of the page uses plus leads worked, regens and chips per
 *   session, chips used, stores, and the first-touch / follow-up / showroom mix.
 *   POST /feedback rows also gain `user`: the license's agentName, looked up from the licenseKey the extension already
 *   sends (reusing the REQUIRE_LICENSE lookup when it ran). The KEY IS NEVER STORED. Omitted when absent.
 *   TESTS: worker-v784 (17, runs the shipped handler; v7.83 fails 15 of 17) and dashboard-agents-v19 (6). On a real day's
 *   perf: rows (10/8) every feedback row reachable from outside joined to its generation by request id. VERIFIED:
 *   run-all 200 suites green, 7,684 assertions, 0 failed.
 *
 * v7.83: WHO IS ON WHICH BUILD. Worker only; extension, reporter and dashboard unchanged. Either deploy order.
 *   perf: rows carried the build (extensionVersion, v7.77) but not who sent the request, so /perf could say
 *   "8% of today's calls came from 9.7.756" and not whose. Each row now gains `agent`: the agentName on the
 *   sender's license (the extension attaches the key to every /generate). The KEY IS NEVER STORED. When
 *   REQUIRE_LICENSE already looked the license up, that record is reused; otherwise the lookup runs inside
 *   waitUntil after the response, so no generation waits on it. agent is null when the request carried no
 *   license. /perf tallies gain byVersion and byAgentVersion ({ rep: { version: calls } }); rows written
 *   before v7.83 count under '(not recorded)'.
 *
 * v7.82: THE DIRECTOR-ONLY READ ENDPOINTS ALSO TAKE "Authorization: Bearer <key>". Worker only; extension,
 *   reporter and dashboard unchanged. Either deploy order.
 *   /feedback/summary, /feedback/range, /feedback/drafts, /degenerate and /perf read a director key from ?key=
 *   or X-LP-Key. Claude's cloud-environment credentials can only send a key as "Authorization: Bearer ..."
 *   (Gil, 10/5: the form's type list has Bearer and nothing else, and its custom-header row did not get
 *   through), so a session holding a valid director key still got 403 on every read. Gil's own browser test
 *   with ?key= returned 200, so the key and its LEADPRO_LICENSES record are good. The gate now also reads a
 *   Bearer token. Nothing else changes: the same director-persona check runs on whatever key is found, and
 *   ?key= / X-LP-Key still win when present. No other route reads Authorization.
 */
/**
 * v7.81: THE SMS REFINE PASS GOES TO GPT-6 LUNA AT REASONING EFFORT 'none' TOO (Gil, 9/24: "yes ship
 *   it as v7.81"). Worker only; extension, reporter and dashboard unchanged. Either deploy order.
 *
 *   THE TEST (9/24, through v7.80, edge cache bypassed). The 30 first-pass SMS drafts from the 11-lead
 *   none run, each refined by the SHIPPED v9.7.715 buildSystemPromptSmsRefine + _lpBuildSmsRefinePrompt,
 *   3 times at each effort with the order alternated: 180 calls, all 200, all with an SMS.
 *                                            low        none
 *     round-trip median                      3,817 ms   1,725 ms
 *     production guards would revert         0 / 90     0 / 90
 *     opens on the customer's first name     90 / 90    90 / 90
 *     source kept (15 first drafts named it) 15 / 15    15 / 15
 *     invented time / money / day / date     0          0
 *     appointment times dropped (9 had them) 9          5     (all one lead; both arms defer to Friday)
 *     non-ASCII introduced                   0          0
 *     semicolons                             0          4     (the one cost seen; style, not fact)
 *     fell to the 5.6 tier                   0          1
 *   "Missing question" (low 2, none 7) was inspected: every one is on two Toyota leads whose FIRST
 *   drafts deliberately ask nothing; low added a question to 16 of those 18, none kept the no-ask
 *   intent more often. Not a defect.
 *
 *   THE CHANGE. v7.79's draftEffort applies when the caller sent no effort, the contract is 'draft',
 *   and the system prompt carries the cache sentinel. The refine pass has no sentinel, so it also
 *   qualifies now when its system prompt carries the refine marker below -- a fixed sentence the
 *   extension's buildSystemPromptSmsRefine emits (v9.7.672 onward):
 *       "An email to this customer has ALREADY been written and is going out."
 *   Only tiers with draftEffort take it (gpt-6-luna); the 5.6 fallback and the nano emergency tier
 *   stay on REASONING_EFFORT. The translation call carries neither marker and stays on 'low' -- it
 *   was not in either test. Explicit efforts are always honoured.
 *   perf: rows keep fullDraft as it was (the refine is NOT a full draft) and gain smsRefine, so
 *   /perf's otherDraftCallsByEffort can be read for this pass.
 *   TO REVERT: drop the `|| _isSmsRefine` term.
 *   VERIFIED: tests/worker-v781.test.js, 15 assertions on the shipped handler and both extension builds
 *   (6 [new], 7 [control], 2 [link] -- the extension's refine prompt really carries the marker, the
 *   main prompt does not); against v7.80 the 6 [new] fail and the other 9 pass. worker-v777's perf
 *   field list gains smsRefine. run-all: 141 suites, 6,472 assertions, 0 failed; pointed at v7.80 the
 *   only failures are worker-v781's own 6 [new].
 */
/**
 * v7.80: /perf's draftsByEffort COUNTS FULL DRAFTS ONLY. Worker only; either deploy order.
 *   v7.79's tally took every primary-tier 'draft'-contract call. The SMS refine pass and translation
 *   are 'draft' contract too, and they stay on 'low', so on the first real traffic (9/23, 02:32 and
 *   02:49 UTC) the "low" bucket was two refine passes (3.2-3.7s on a ~7.4k-char prompt) set against two
 *   full drafts under "none" (3.7-4.3s on ~33k). Read as none-vs-low it said the opposite of the test.
 *   1  perf: rows gain fullDraft: the draft contract AND the cache sentinel, the same test that decides
 *      v7.79's draftEffort (only buildSystemPrompt emits the sentinel: the main draft and the voicemail
 *      button).
 *   2  draftsByEffort holds full drafts only; the other draft-contract calls go to a new
 *      otherDraftCallsByEffort beside it. Rows v7.79 wrote have no fullDraft flag and are sorted by
 *      sysChars >= 15,000 (full ~33k, refine ~7.4k).
 *   LEFT ALONE: every generation path, the efforts sent, the cascade, the subject lift, and every
 *   other perf field and tally.
 *   VERIFIED: tests/worker-v780.test.js, 8 assertions on the shipped handler; against v7.79 the 5
 *   [new] fail and the 3 [control] pass. worker-v779's /perf check now pins only the "none" bucket
 *   and the lift count (the "low" bucket is what this build corrects), and worker-v777's perf field
 *   list gains fullDraft. run-all: 134 suites, 6,249 assertions, 0 failed. Pointed at v7.79, the only
 *   failures are worker-v780's own 5 [new] assertions.
 */
/**
 * v7.79: FULL DRAFTS GO TO GPT-6 LUNA AT REASONING EFFORT 'none' (Gil, 9/24: "if none holds up, ship it
 *   as v7.79"). Worker only; extension, reporter and dashboard unchanged. Either deploy order.
 *
 *   THE TEST (9/23, 8:03-8:10 PM Central, through v7.78, edge cache bypassed). The 11 real leads of
 *   the v9.7.701 M4 harness (two per rooftop plus the Audi Lafayette dump), their prompts in the
 *   M4 layout, sent 3 times at each effort with the order alternated: 66 calls, all 200, all drafts.
 *                               low       none
 *     worker latency median     5,433 ms  3,024 ms   (-44%)
 *     worker latency p90        6,686 ms  3,692 ms
 *     worker latency max        7,553 ms  4,101 ms
 *     output tokens median      537       275        (reasoning: ~300 -> ~23)
 *   'none' was faster on 10 of 11 leads.
 *   CONTENT, read side by side: equally specific and on-rule. Zero lists, zero volunteered payment
 *   or out-the-door figures, zero non-English on both sides. Where the two differed on a fact,
 *   'none' was right both times: it quoted the lead's exact trade mileage where 'low' rounded it
 *   wrongly, and it answered the customer's AWD question the prompt tells it to address. Trade
 *   mentions rose 2 -> 5, all on leads whose own record carries a TRADE-IN.
 *   STRUCTURE is where 'none' is sloppier, and every case is caught:
 *     - 1 of 33 abandoned the email after 1.5s (a 1-char field, no voicemail). The degenerate
 *       guard rejected it and 5.6 Luna answered at 'low' (degen row 01:06:22 UTC).
 *     - 1 of 33 double-encoded the email. v7.73's repair unwrapped it (degen row 01:04:50 UTC).
 *     - 7 of 33 had no top-level subject (2 of 33 at 'low'). The extension takes the subject ONLY
 *       from that key and strips a leading Subject: line from the body, so the model's subject was
 *       thrown away and a generic one built. Item 3 lifts it: 6 of the 7 recoverable (both at 'low').
 *   Not tested at 'none', so NOT changed: the SMS refine pass, translation, the recovery tiers.
 *
 *   WHAT CHANGED
 *   1  gpt-6-luna's cascade row gains draftEffort: 'none'. It applies ONLY when the caller sent no
 *      reasoningEffort, the contract is 'draft', and the system prompt carries the cache sentinel
 *      (only buildSystemPrompt emits it: the main draft and the voicemail button). An explicit
 *      effort, 'low' included, is honoured as before. REASONING_EFFORT stays 'low', so escalation,
 *      the recovery-tier clamp and the START line are unchanged; an [EFFORT] line says when the
 *      tier default applied. 5.6 Luna and 5.4-nano keep 'low': a draft that falls back gets the
 *      effort those models were measured on.
 *   2  The phone-ask regen edits at the effort of the draft it edits (was the request's baseline).
 *   3  liftEmbeddedSubject: a draft with no usable top-level subject whose email starts with a
 *      "subject:" line (any case), or is an object with its own subject, gets that subject as the
 *      top-level key. Nothing else changes; the email is returned exactly as written. Logged as
 *      SUBJECT-LIFTED with the source and length only. It also recovers the 'low' cases.
 *   4  perf: rows gain `effort` (what was sent) and `subjectLifted`. /perf tallies gain
 *      draftsByEffort {calls, latencyMedian} for primary-tier drafts, and a subjectLifted count.
 *      degen: rows record the effort actually sent (was the request's baseline).
 *
 *   TO REVERT: delete draftEffort from the gpt-6-luna row. Items 3 and 4 are independent of it.
 *   WATCH: /degenerate byModel for gpt-6-luna rejected rows (the abandonment rate was 1 in 33 on 33
 *   calls, which is a wide estimate), /perf draftsByEffort, and byTier fallback counts.
 *
 *   LEFT ALONE: the cascade, timeouts, budget, REASONING_EFFORT, escalation, the cache fields, the
 *   degenerate guard and v7.73 repair, the classifier, everything v7.77 and v7.78 added.
 *
 *   VERIFIED: tests/worker-v779.test.js, 21 assertions on the shipped handler. Against v7.78 all 10
 *   [new] fail and all 11 [control] pass. Three existing assertions updated with notes:
 *   worker-v778 (effort left out of its primary payload shape), worker-v777 (the perf row's field
 *   list gains the two fields), regen-effort (its scope window widened past the new comment).
 *   run-all: 131 suites, 6,193 assertions, 0 failed. Pointed at v7.78, the only failures are
 *   worker-v779's own 10 [new] assertions.
 */
/**
 * v7.78: THE CASCADE MOVES DOWN ONE RUNG FOR GPT-6 LUNA (Gil, 9/23). Worker only; extension v9.7.706,
 *   reporter v1.22 and the dashboard are unchanged (none of them names a model). Deploys in either
 *   order against any extension build: the request and response shapes are untouched.
 *
 *   WHAT CHANGED
 *   1  MODEL_CASCADE  primary gpt-6-luna, fallback gpt-5.6-luna, emergency gpt-5.4-nano-2026-03-17
 *      (was gpt-5.6-luna / gpt-5.4-nano / gpt-4.1-nano). Each model moved with its own settings:
 *        gpt-6-luna    3500 tokens, 12000ms, reasoning, cacheBreakpoints ON. Its model page: effort
 *                      none..max (the same six as 5.6), prompt caching supported, cache writes 1.25x,
 *                      and GPT-6 takes prompt_cache_options.ttl '30m' in place of retention.
 *        gpt-5.6-luna  3500 tokens, reasoning, cacheBreakpoints ON (as it has run since v7.44).
 *                      Takes the FALLBACK SLOT's 8000ms, not its own 12000ms (see BUDGET).
 *        gpt-5.4-nano  3500 tokens (its own figure; 4.1-nano's 2000 would starve a reasoning model),
 *                      no temperature, reasoning, cacheBreakpoints OFF so it gets
 *                      prompt_cache_retention '24h', a plain system string, and the sentinel stripped.
 *                      Timeout cap 8000 (its own figure; was 5000 for 4.1-nano). See BUDGET.
 *   2  TIER_EFFORTS gains gpt-6-luna. gpt-4.1-nano's entry stays, so putting it back is one line.
 *   3  A MODEL-SPECIFIC 401/403/404 NO LONGER ENDS THE CASCADE. `fatal` stopped the ladder on any
 *      401/403/404. Right for a bad key, which every tier shares; wrong for "this project cannot use
 *      this model" (404 model_not_found, or a 403 naming the model), where the next tier is a
 *      different model that works. Until now every tier was a model the project already ran, so it
 *      never mattered. With a brand-new primary it is the likeliest deploy-day failure: if gpt-6-luna
 *      is not yet enabled on the project, v7.77's rule would have served SAFE_FALLBACK on EVERY
 *      request and never tried 5.6 Luna. Now: error.code 'model_not_found' or a message naming a
 *      model -> not fatal, the next tier runs, and the FAIL line still carries the status.
 *
 *   BUDGET (unchanged total, 24000ms). Worst case, primary and fallback both time out:
 *   12000 + 8000 + 3700 = 23700ms, all three tiers attempted, exactly as since v7.39. The fallback
 *   slot cannot exceed ~9200ms or the emergency tier stops being admitted after a primary timeout,
 *   so 5.6 Luna runs at 8000ms there. ITS P99 AS PRIMARY WAS ~9.6s (P95 ~8.2s, 7/31), so roughly one
 *   in twenty FALLBACK calls that run long will time out into the emergency tier. Fallback calls
 *   are rare, and /perf shows every one. The emergency cap of 8000 only matters when the tiers
 *   above failed FAST (the 7/31 17:06 shape, all in <250ms); after timeouts the budget clamps it to
 *   3700 either way. An escalated regen keeps the v7.64 trade: gpt-6-luna at 'high' for 18000ms,
 *   5.6 Luna at 'low' for 5700ms, no emergency attempt.
 *
 *   WHAT THIS GIVES UP, stated plainly: every tier is now a reasoning model. v7.39 put gpt-4.1-nano
 *   (non-reasoning) back at the bottom on purpose, after the 7/31 17:06 event failed all three
 *   GPT-5 tiers in 73-243ms, and because the v7.30/W2 reasoning-burn failure shape cannot empty a
 *   non-reasoning model. That backstop is gone again, as it was in v7.38; Gil's call. gpt-4.1-nano
 *   remains CLASSIFIER_MODEL (unchanged).
 *
 *   CONFIRMED FROM THE PROMPT-CACHING GUIDE: explicit prompt_cache_breakpoint blocks, ttl '30m' only,
 *   1.25x writes, 0.1x reads and the 1,024-token minimum all apply to "GPT-5.6 and later", which
 *   includes GPT-6 Luna. The guide also lists reasoning effort, verbosity and response format as
 *   part of the cached prefix; LP holds all three constant across drafts ('low', 'low', json_object),
 *   so one prefix is shared, exactly as on 5.6. `configuration_update` (GPT-6's way to vary effort
 *   without breaking the prefix) is a Responses API input item and buys LP nothing: drafts never
 *   vary effort, and the 'none' probes carry their own short system prompt, a separate prefix anyway.
 *   NOT VERIFIED, AND HOW IT WOULD SHOW: `verbosity` on Chat Completions for GPT-6 Luna is not spelled
 *   out. If it were rejected, the primary fails FAST with a 400 (never fatal), 5.6 Luna answers, and
 *   the Worker log reads `PRIMARY FAIL gpt-6-luna <ms> status=400 -> <message>` on every request.
 *   /perf would show tier=fallback on nearly every row. No latency data exists for GPT-6 Luna yet;
 *   12000ms is the primary slot as it stood, not a measurement.
 *
 *   LEFT ALONE: TOTAL_BUDGET_MS, MIN_TIMEOUT_MS, the escalated-primary budget, REASONING_EFFORT
 *   'low', the escalation clamp, CACHE_TTL, the breakpoint/sentinel logic, the classifier, the
 *   regen guard, degenerate handling, and everything v7.77 added.
 *
 *   VERIFIED: tests/worker-v778.test.js, 20 assertions. It drives the shipped handler with the model
 *   API scripted by call index and a virtual clock, so the real timeout arithmetic runs. Against
 *   v7.77, all 11 labelled [new] fail and all 9 labelled [control] pass. Four existing assertions
 *   pinned the old cascade and were updated, each with a note: safe-fallback-contract (tokens 3500
 *   on all three; the family-diversity check, which would have passed on name-splitting alone, now
 *   records that every tier reasons; the 400-not-fatal pin accepts the new fatal line),
 *   regen-effort (cacheBreakpoints on both Luna tiers, read from the cascade rows), worker-smoke
 *   (the v7.61 check targets the pre-5.6 tier, now third), worker-v777 (its byte-identity control
 *   normalises the model name). run-all: 130 suites, 6,172 assertions, 0 failed.
 */
/**
 * v7.77: SEVEN ITEMS FROM THE v7.76 REVIEW. Pairs with extension v9.7.706 (items 4 and 7); either can
 *   deploy first. Reporter unchanged at v1.22 -- see item 3. Privacy posture unchanged (v9.7.489): every
 *   new field is an id, a length, a count, a timing or a build string; no prompt text, customer data or
 *   draft content is logged or stored.
 *
 *   1  /list-licenses LISTS LICENSES ONLY. It did one unprefixed list() -- the first 1,000 keys of a
 *      namespace shared with commit:, degen:, feedback:, invite: and now perf: rows -- filtered out only
 *      feedback:, then did one KV read per remaining key and returned each parsed row as a "license".
 *      THE REVIEW'S CLAIM WAS WRONG IN ONE RESPECT: real licenses could NOT fall outside the first 1,000
 *      keys. KV lists in UTF-8 byte order; 'L' (0x4C) sorts before every lowercase byte, so every LP- key
 *      comes before every telemetry key, and a license is crowded out only if there are more than 1,000
 *      uppercase keys. THE REAL HARMS were the rest of that page: ~1,000 minus the license count of
 *      commit:/degen:/invite: rows read and returned as licenses, and invite: rows carry
 *      customerEmail -- customer email addresses in the license list. Now: the 'LP-' prefix, paged with
 *      the cursor. Every writer in this file mints 'LP-' + 8 characters; the DIRECTOR_KEYS value is a
 *      DIRECTOR_KEYS env value, never a KV record. The live namespace could not be read from here, so
 *      instead of assuming, two list-only passes look for anything else: uppercase keys before the first
 *      lowercase byte that are not 'LP-' (an older format), and 'lp-' keys (the pre-v7.37 validate-license
 *      backfill wrote under the key as typed). Both are INCLUDED, flagged keyFormat, and named in a new
 *      keyFormats field, never silently dropped. [LIST-LICENSES] logs the counts. Deploy and call it once:
 *      keyFormats.other and keyFormats.lowercase answer "are there older formats" on the real data.
 *   2  /feedback/summary byScenario passes e.signal to _tallyBucket (v7.51 gave every other bucket it;
 *      scenario explicitDown was always 0) and applies the v7.52 abandoned->incomplete rewrite before the
 *      loop, so scenario buckets reconcile with the top-line totals beside them.
 *   3  CENTRAL DAYS for /feedback/summary (date= and its default) and /feedback/range (day list, per-day
 *      buckets, totals), matching /feedback/drafts and /degenerate. Rows are placed by their own ts (the
 *      field /feedback/drafts filters on), falling back to the key's server timestamp; each UTC-date prefix
 *      is read once per request. Both responses gain tz:"America/Chicago". A malformed date is now a 400.
 *      THE REPORTER NEEDS NO CHANGE, and that corrects the premise: reporter v1.22 has ZERO reads of
 *      /feedback/summary or /feedback/range. It reads feedback: rows from KV directly and has filtered
 *      them to the Central day since v1.7; the "stay on their existing UTC basis" note in v7.29 describes
 *      these two endpoints, not the email. So the email was already Central, and this build makes the
 *      endpoints AGREE with it. The endpoint consumer is dashboard/index.html, whose ranges all end on
 *      Central today and which already asks for to+1 to catch the UTC-next-day evening; against v7.77 the
 *      extra day is tomorrow and empty, against v7.76 it does what it always did, so it is correct with
 *      either proxy and is not changed. TRANSITION: nothing is written differently, so there is no
 *      transition DAY -- every day re-renders on the Central basis the moment this deploys. What moves is
 *      the 7 PM-midnight Central slice (CDT; 6 PM-midnight CST), from the next day to its own day: 3.2% of
 *      the 496 feedback rows in the 9/1-9/22 exports, 0-19% on any one day (19.2% on 9/17). A single-day
 *      summary moves by that day's evening minus the previous day's; a range loses the evening before its
 *      first day. Numbers remembered from before the deploy can differ by those amounts; the reporter's
 *      emails will not, because they were already on this basis.
 *   4  THE BUILD THAT ASKED. body.extensionVersion (v9.7.706+) is clamped to 24 characters of
 *      [A-Za-z0-9._+-], appended to the START line as ` ext=<ver>`, and stored on degen: rows and perf:
 *      rows. Absent -- any older extension -- the START line and degen: rows are byte-identical to v7.76.
 *   5  A CLASSIFIER FAILURE IS NOT A "NO". classifyPhoneAsk returned false on a non-OK response or a
 *      throw, so a broken classifier printed sms=NO -- v7.64 hid a 400 on every call that way. It now
 *      returns { state: 'yes'|'no'|'failed' } with the HTTP status or error; a failure prints its own
 *      `CLASSIFY FAILED sms=HTTP 400 ...` line, the diag says FAILED, classifyFailed=true (so the existing
 *      edge-cache gate skips it), and the PREFILTER shadow line says FAILED rather than comparing against
 *      a verdict that does not exist. Behaviour is unchanged: a failed field counts as no flag and the
 *      primary draft is kept.
 *   6  DURABLE PERFORMANCE COUNTERS. One row per generation, perf:<ts>:<requestId>, 14-day TTL, written
 *      on ctx.waitUntil inside its own try like degen: rows; one key per row, never a shared counter (KV
 *      allows one write per key per second). Written at every exit: success, an exhausted cascade
 *      (tier 'exhausted') and an edge-cache HIT (tier 'edge'), so the HIT count can be non-zero. Fields:
 *      ts, requestId, extensionVersion, contract, tier, model, latency, total, sysChars, userChars,
 *      promptTokens, cachedTokens, writtenTokens, edgeCache (HIT/MISS/BYPASS), classifier
 *      (ran/skipped/failed), prefilterWouldSkip, prefilterMiss, regenerated, regenRejected (boolean; the
 *      reason stays in the log). ~430 bytes. NEW director-gated GET /perf?date=YYYY-MM-DD (Central day)
 *      returns the rows and tallies: calls per tier and per contract, edge-cache HIT/MISS/BYPASS,
 *      classifier ran/skipped/failed, prefilter wouldSkip rate and miss count, and cached/uncached tokens
 *      (median, mean, hit count) for primary-tier DRAFTS split at sysChars 30,000 -- pre-M4 ~20-25k vs
 *      post-M4 ~32.5k. perf: is lowercase, so item 1 never lists it. VOLUME: the 9/11 and 9/17 exports
 *      show ~86-92 generations/hour in the afternoon, ~60% drafts and ~40% fact probes; over a ~12-hour
 *      day that is roughly 700-1,100 perf writes on a weekday (~30,000/month), ~6 MB held at the 14-day
 *      TTL. On the Workers Paid plan that is ~3% of the 1M included monthly writes. On the FREE plan the
 *      KV limit is 1,000 writes per DAY for the whole account, which this alone could exceed and which
 *      the existing feedback:/commit: writes already share -- so env.PERF_ROWS='off' stops the writes and
 *      'draft' keeps only the draft contract (~60%). Default 'all'. Check the plan before deploying.
 *   7  SAFE_FALLBACK_TEXT IS NEUTRAL. It asked "would today or tomorrow work better to come in?" on
 *      every lead and carried unfilled [Agent] / [Store] placeholders. Now: "Thanks for reaching out. I'm
 *      pulling your information together and will follow up shortly." in all three fields, no brackets,
 *      no visit. Still three fields, so an older client parses it; v9.7.379+ never renders it and
 *      v9.7.706 shows the agent a failure notice instead.
 *
 *   NOT IN THIS BUILD, as agreed: prefilter gating and edge-cache removal wait for a week of /perf data.
 *   No change to the cascade, timeouts, cache breakpoints, regen guard or degenerate handling.
 *
 *   VERIFIED: tests/worker-v777.test.js, 52 assertions, drives the shipped handlers against a stubbed
 *   KV that lists in byte order and pages with a cursor. Against v7.76, 39 fail; the 13 that pass are
 *   12 labelled controls (unchanged behaviour, byte-identity when absent) and 1 labelled finding (the
 *   KV byte order). safe-fallback-contract.test.js inverts one assertion on purpose (it pinned the
 *   placeholders as present). commit-persistence's TDZ scan stays clean: the perf state is built in
 *   helpers outside that span. run-all: 129 suites, 6,152 assertions, 0 failed.
 */
/**
 * v7.76: A FEEDBACK ROW COULD NOT SAY WHICH BUILD WROTE IT, AND THAT COST TWO WRONG DIAGNOSES.
 *   The row carries the rating, the signal, the chips and the drafts, and nothing at all about the
 *   extension that produced it. Twice in three days that turned a one-field filter into a
 *   deduction, and the second deduction was wrong:
 *     9/18 - three rows carried drafts.final and drafts.prior with no drafts.onScreen. Since the
 *            shipped capture writes all three as ONE object literal, the only available conclusion
 *            was "a build older than v9.7.674 is in the field". That happened to be correct.
 *     9/19 - five rows leaked a customer first name. I attributed it to that same stale build.
 *            It was not: 37 of 37 rows that day carried onScreen, so every one was current, and
 *            the real cause was the prior draft being scrubbed after clearFields() had nulled
 *            lastScrapedData (fixed extension-side in v9.7.683). Chasing the stale build would
 *            never have stopped it.
 *   One field ends that guessing. Stored the same way workerRequestId has been since v7.58 --
 *   clamped, and OMITTED ENTIRELY when absent, so rows from a pre-v9.7.684 extension keep exactly
 *   the shape they have today and `extensionVersion` present is itself the marker that a row can
 *   be attributed. It is a build string, not customer data, so it sits inside the v9.7.489 posture
 *   without argument -- the same reasoning v7.56 used to store note TYPE.
 *   REQUIRES NO EXTENSION CHANGE TO BE SAFE: an older extension simply sends nothing and the field
 *   is absent. Pairs with extension v9.7.684, which starts sending it.
 *
 * v7.75: A REPAIR THAT MADE IT WORSE, ACCEPTED BECAUSE THE ONLY TEST WAS THAT THE CALL SUCCEEDED.
 *   LIVE, 9/11, request 7e0d2e6b — a customer, Audi Lafayette, agent [rep]. Gil: "Very
 *   short response for this agent." What reached her was an SMS consisting of the customer's first
 *   name and the signature, and a one-sentence email. The extension log alone could not say whether
 *   the model sent that or something downstream dropped it; the worker log settles it.
 *
 *     PRIMARY OK  gpt-5.6-luna 4641ms finish=STOP
 *     CLASSIFY    sms=NO email=YES phoneOnFile=true
 *     PREFILTER   shadow pf(sms=true email=true) model(sms=false email=true)
 *     REGEN       triggered (email flagged)
 *     REGEN OK    gpt-5.6-luna 4526ms
 *     FINAL       regenerated=true flagged=true classifyFailed=false
 *
 *   THE MODEL DID NOT SEND THAT DRAFT. The regen did. The email asked for a phone number already on
 *   file, which is precisely what the regen exists to strip, and its revision prompt says "remove
 *   ONLY the phone-number request and keep every other field, sentence, and status fact identical".
 *   The model returned a gutted object instead.
 *
 *   THE PROOF IS THE CLASSIFY LINE, and it is worth stating because the obvious reading is that the
 *   model produced a short draft: it reads sms=NO, so the TEXT was not degenerate when the primary
 *   returned. It was degenerate after. The regen destroyed a field it was explicitly told not to
 *   touch, and this worker took it, because the only condition on the swap was regenResult.ok —
 *   which reports that the HTTP call succeeded and nothing at all about the content.
 *
 *   So the safety net was able to replace a good draft with a worse one and log success while doing
 *   it. That is a more serious defect than the phone ask it was repairing.
 *
 *   THE GUARD. regenGuard compares the revision against the draft it would replace and rejects it
 *   unless it is plausibly the same message: no field that carried something comes back empty
 *   (subject included), no substantive field collapses below an absolute floor, and no substantive
 *   field loses most of its length. The tolerances are asymmetric on purpose — a FLAGGED field is
 *   expected to lose a sentence and may lose more; an UNFLAGGED field was supposed to come back
 *   identical, so a large loss there is evidence the model rewrote what it was told to preserve.
 *   On the incident the SMS went to 39 characters and the email kept roughly a seventh of itself,
 *   and the two tests catch the two fields independently.
 *
 *   NO SECOND CLASSIFIER CALL. The path has already spent two model calls, and this failure is a
 *   SHAPE rather than a judgement — the fields are present and they are empty. Length against the
 *   draft being replaced answers it with no extra round trip and no extra latency.
 *
 *   FAILS TOWARD THE PRIMARY. A rejected regen keeps the primary, which may still carry the phone
 *   ask. That is a small defect where an empty draft is a total one, and the trade is deliberate.
 *   The single case that passes unchecked is a primary that does not parse, because then there is
 *   no baseline and rejecting would discard the only repair available.
 *
 *   OBSERVABILITY. New REGEN REJECTED line naming the field and the measurement that failed, and
 *   FINAL now carries regenRejected — without it, a rejected regen and a regen that never ran look
 *   identical in the log, which is the exact complaint the v7.48 note in this file records about
 *   an earlier skip. The rejected case is also excluded from the clean-generation cache gate,
 *   which flagged already implied; the term is spelled out so the intent survives an edit to
 *   either flag.
 *
 *   ALSO SEEN IN THE SAME TRACE AND NOT ACTED ON: the PREFILTER shadow flagged the SMS as a phone
 *   ask and was right, while the model classifier that actually gates the regen said no. The
 *   prefilter observes only, so it changed nothing here, and gating on it is a separate decision
 *   with its own evidence bar (v7.48: ship it once wouldSkip is common AND miss has stayed at zero).
 *   Recorded rather than folded in.
 *
 *   VERIFIED: new regen-guard.test.js, 45 assertions, EXECUTING the shipped regenGuard. The two
 *   gutted drafts are verbatim from the extension's [LP RAW DIAG] on request 7e0d2e6b; the primary
 *   is reconstructed at ordinary length, because this worker logs character counts and never the
 *   text (the v9.7.489 posture) so the real primary is not recoverable. The rejection is asserted
 *   from each field independently, and the FALSE-POSITIVE direction is covered at least as heavily
 *   as the true one -- an identical regen, a whitespace reflow, a slightly longer rewording, and
 *   the one-sentence repair the regen exists to produce are all accepted, because rejecting a good
 *   revision means shipping the phone ask. The wiring is asserted too: the swap reads the verdict
 *   rather than regenResult.ok, the rejection is logged with its reason, FINAL distinguishes a
 *   rejected regen from one that never ran, and the rejected case is out of the cache gate.
 *   NON-VACUITY is behavioural and in-build, each paired with a control: removing the ratio test
 *   re-accepts the gutted email, removing the floor re-accepts a greeting-length SMS, and
 *   collapsing the two bars into one re-accepts an unflagged field that lost half of itself.
 *   101 suites green across the repo (4,711 assertions, +45). No behaviour changes on any path
 *   where the regen returns a comparable draft.
 *
 *   ONE ASSERTION OF MINE WAS WRONG AND THE CODE WAS RIGHT: I expected the incident to be reported
 *   by the ratio test, and the SMS is 39 characters, so the absolute FLOOR fires first. That is the
 *   better order and the more legible message, so the assertion was corrected to what the guard
 *   does rather than the other way round.
 *
 *   Builds on v7.74.
 */
/**
 * v7.74: THE TALLY COULD NOT READ ITS OWN OLDER ROWS. Two counter repairs, no behaviour change.
 *   Nothing about a generation, a rejection or a repair moves in this build — only the summary the
 *   export prints on top of rows that were already correct.
 *
 *   (1) emailShapes MISCOUNTED EVERY PRE-v7.73 ROW, and this is the second wrong summary over the
 *   same counter in two days. v7.73 added shape.emailIsJson and keyed the double-encoded /
 *   abandoned split on it. That is right for rows v7.73 writes and silently wrong for every row
 *   v7.72 had already put in KV: those have no such field, so `r.shape.emailIsJson` read undefined
 *   and they fell through into "abandoned". On 9/8 that reported 3 double-encoded / 6 abandoned
 *   where the nine raw rows plainly say SEVEN and TWO — the four pre-deploy rows whose samples
 *   begin '{"subject":' are double-encoded and were filed as abandonments.
 *   Replaced with a ladder, most authoritative first: outcome 'repaired' (definitionally the
 *   double-encoded shape); then shape.emailIsJson, tested for PRESENCE so a legitimate 0 is a
 *   verdict rather than a fall-through; then the sample's first character, which a pre-v7.73 row
 *   still carries and which begins '{' exactly when the field was an envelope. A row that answers
 *   to none of these is reported as `unclassified` rather than guessed into a bucket — the same
 *   instinct as the -1 used for absent lengths, which I had and did not apply here.
 *
 *   (2) byFinish SPLIT ONE VALUE ACROSS TWO BUCKETS. The reject path records openaiFin ('stop');
 *   the v7.73 repair path recorded the normalised finishReason ('STOP'). 9/8 came back as
 *   {STOP: 3, stop: 6} for what is one finish reason on nine rows. Both paths now record the raw
 *   upstream value, and the tally lowercases — so rows already in KV fold correctly and no backfill
 *   is needed to make an old row readable.
 *
 *   THE GENERAL LESSON, worth more than either fix: an export is read across builds, so a summary
 *   must be written for the rows that EXIST rather than for the rows this version writes. Both
 *   defects were mine, both were invisible in the aggregate and obvious in the raw rows, and the
 *   raw rows were right every time.
 *
 *   VERIFIED against Gil's actual 9/8 export: the nine real rows, seeded verbatim, now tally
 *   7 double-encoded / 2 abandoned / 0 unclassified and byFinish {stop: 9}. Under v7.73 the same
 *   nine produce 3/6 and {STOP: 3, stop: 6}.
 *
 *   Builds on v7.73.
 */
/**
 * v7.73: STOP THROWING AWAY GOOD EMAILS — AND COUNT THEM ON THE AXIS THAT ACTUALLY SEPARATES THEM.
 *   Both changes come straight out of the first afternoon of v7.72 data, and one of them corrects
 *   v7.72's own summary.
 *
 *   WHAT THE DATA SAID. Five rejections on 9/8, every one gpt-5.6-luna / finish=stop / primary /
 *   attempt 0 / effort low. FOUR of the five carried 410-468 characters in the email field that
 *   parse as a complete JSON object with a subject inside — a finished email, wrapped one layer too
 *   deep. Three of those four ALSO filled the top-level subject correctly, so the model wrote the
 *   subject twice. Only the fifth was a real abandonment: a 7-character email field holding the
 *   literal word "subject", with a good 24-character subject sitting correctly at top level.
 *
 *   (1) THE UNWRAP. We were discarding a verified-good email and paying for a second model call —
 *   3.7 to 5.7 seconds and a full generation, for output we already had. repairNestedEmail lifts
 *   the body out and rebuilds "Subject: <subject>\n\n<body>", the shape a clean generation
 *   produces, so a repaired draft is indistinguishable downstream. THE INNER BODY KEY IS NOT
 *   GUESSED: samples truncate at 40 chars so that name was never visible, and it takes the longest
 *   non-subject string value after preferring the conventional names. STRICTLY A RESCUE — it runs
 *   only on text already about to be rejected, returns null unless the rebuilt body passes the
 *   ordinary degenerate check on its own, and leaves the original text untouched when it returns
 *   null. It cannot turn a passing response into a failing one, and it cannot admit a body the
 *   guard would otherwise refuse.
 *
 *   A RESCUED GENERATION IS STILL A DEFECT AND IS STILL RECORDED. It now succeeds, so it would have
 *   vanished from the failure path that recorded it yesterday — and seeing whether the model's
 *   behaviour changes was the entire reason for measuring. Same key prefix, same export,
 *   distinguished by `outcome`: rejected or repaired.
 *
 *   (2) THE TALLY WAS SPLIT ON THE WRONG AXIS, and that was mine. v7.72 reported
 *   emailRejections{subjectPresent, subjectEmptyOrAbsent}. One afternoon of real rows showed it
 *   separates nothing: the 16:35 row was double-encoded WITHOUT a top-level subject, and the 13:15
 *   abandonment HAD one, so the summary filed each under the other's heading. The question that
 *   does separate them is whether the email field is itself a JSON envelope. The shape now records
 *   emailIsJson and the export reports emailShapes{doubleEncoded, abandoned} plus byOutcome. The
 *   raw rows were always right; only my summary of them was not.
 *
 *   EXPECT THE NUMBERS TO MOVE, and it is the fix working rather than the defect stopping: fallback
 *   hits and PRIMARY failures should fall by roughly the double-encoded share (4 of 5 in the only
 *   sample there is), while the /degenerate count stays about the same with most rows now reading
 *   outcome=repaired. If the count itself falls, that is the model changing, not us.
 *
 *   Builds on v7.72.
 */
/**
 * v7.72: A DAY OF DEGENERATE-EMAIL SAMPLES, ON DEMAND — AND THE ONE FACT THE LOG LINE NEVER CARRIED.
 *
 *   THE FAILURE. 27 PRIMARY rejections on 9/7 (4,770 requests), 4 on 9/6, 10 on 8/29 — every one
 *   "Degenerate field content" and, on every sample read so far, on the EMAIL field. The three
 *   captured in the 9/7 log export were [email: "subject"], [email: "subject_placeholder"] and
 *   [email: "{"subject":"Your 2022 RAV4 appraisal opt…"]. All recover on fallback, so nothing has
 *   ever reached a customer; the cost is a wasted primary call (3-7s) and a second model call, and
 *   it is most of why "with regen" latency sits near 10s against a 188ms median.
 *
 *   WHAT COULD NOT BE ANSWERED, and it is the whole reason this build exists. The failure line has
 *   named the offending field since v7.47. It has never said what the REST of the envelope held.
 *   So when email came back as the word "subject", nobody could tell whether the subject field had
 *   a real subject in it (the model collapsed two fields into one) or was empty too (the model
 *   abandoned the envelope). Those are different defects with different fixes. Guessing between
 *   them is exactly the move this project keeps paying for, so this build measures instead.
 *
 *   hasDegenerateField now returns the envelope SHAPE alongside the field and sample: the length of
 *   sms, email, subject and voicemail, the length of the email body with the Subject: line stripped,
 *   and the envelope's own top-level key names. LENGTHS, NEVER CONTENT — the v9.7.489 posture, the
 *   same shape as sysChars/userChars. -1 distinguishes "absent or not a string" from 0 "present but
 *   empty", which is itself a finding.
 *
 *   PERSISTED, BECAUSE WORKER LOGS ARE NOT. This rejection has existed only as a console line, and
 *   Cloudflare does not retain those — so "get me a day of these" has meant catching them live. One
 *   record per rejection now lands in KV beside the feedback rows (14-day TTL) and
 *   GET /degenerate?date=YYYY-MM-DD returns the day, with tallies by field, model and finish reason
 *   plus emailRejections{subjectPresent, subjectEmptyOrAbsent} — the collapse question, answered
 *   directly at the top of the response.
 *
 *   NOTHING ABOUT A GENERATION CHANGES. The record is written AFTER the failure is already decided,
 *   inside its own try, on ctx.waitUntil. A KV problem cannot slow, alter or break a draft that is
 *   already on its way to the next tier. The error STRING is unchanged, so anything keyed on
 *   "Degenerate field content" still matches verbatim.
 *
 *   DIRECTOR-GATED. /degenerate carries draft-field samples and prompt sizes, so it sits behind the
 *   same door as /feedback/drafts rather than beside the unauthenticated /valuefact.
 *
 *   WHAT IS STORED, PLAINLY: lengths, model, tier, finish reason, latency, prompt sizes, reasoning
 *   effort, attempt index, and the SAME 40-char sample the log line has carried since v7.47 — a
 *   value the guard has already judged degenerate, so in practice "subject", "{", or a JSON
 *   fragment. If a sample ever turns out to be real prose, that IS the finding, and it is 40
 *   characters of our own draft rather than of customer input. No prompt text, no lead data, no
 *   contact data.
 *
 *   NOT FIXED HERE. The cause is still unknown and is not guessed at. This build makes one day of
 *   traffic answer the question.
 *
 *   Builds on v7.71.
 */
/**
 * v7.71: THE PAIRS EXPORT COULD NOT NAME THE GENERATION IT WAS DESCRIBING. One field, added to
 *   one projection, and the write side already had it.
 *
 *   FOUND WHILE CHASING AN EMPTY DRAFT. Gil's 9/5 export carries a Community Kia Baytown row
 *   (Facebook, lead 2078978836, 8:26 AM) whose sms, email and voicemail are ALL EMPTY with
 *   prior:null — the v9.7.604 signature, which that build recorded as one agent at one store and
 *   left alone because the cause was unknown. It has now recurred on a different agent at a
 *   different store, so the one-agent locus is gone and the question "what did the model actually
 *   return for that generation" became the one worth being able to ask.
 *
 *   POST /feedback has persisted workerRequestId since v7.58 — the extension sends it (v9.7.564),
 *   it is an opaque proxy-minted UUID carrying no lead or customer data, and it sits inside the
 *   v9.7.489 posture without argument. GET /feedback/drafts, which is what every consumer of the
 *   pairs export reads, listed the row's other fields and silently dropped this one. So the data
 *   was in KV the whole time and unreachable from the artefact Gil actually works from.
 *
 *   WHAT IT JOINS TO, STATED PLAINLY, BECAUSE IT IS NOT KV. Nothing is stored under the requestId.
 *   It is the correlation id in this worker's own console lines — START, PRIMARY OK, CLASSIFY,
 *   REGEN, FINAL, SAFE_FALLBACK — so an export row now names the log trace for its generation.
 *   That is a real join and it is the one v7.58's header describes ("a generation's requestId
 *   existed only in these logs, so a /feedback row could never be tied"). It is ALSO only as good
 *   as log retention: live tailing will not reach this morning's 8:26 row, so this makes the NEXT
 *   empty draft diagnosable rather than the last one.
 *
 *   ADDITIVE AND SHAPE-PRESERVING. Conditionally spread, matching the write side line for line: a
 *   row without the key is byte-identical to what it is today, so every existing consumer behaves
 *   identically and `workerRequestId` present is itself the marker that a row is correlatable.
 *
 *   NEW SUITE feedback-export-join.test.js drives the SHIPPED handler — the worker is loaded as a
 *   module and GET /feedback/drafts is called against a stubbed KV, not regex'd — because a regex
 *   over source text is what stayed green through two live outages (see worker-smoke.test.js).
 *
 *   NOT CHANGED, AND DELIBERATELY: the empty-draft cause itself is still unknown and is not
 *   guessed at here. The reporter's Rejected Sessions table also does not carry the id; that is a
 *   reporter change and was not asked for.
 *
 *   Builds on v7.70.
 */
/**
 * v7.70: NOTHING COULD ASK HOW OLD A STORE'S INCENTIVE DATA WAS, AND THE META BLOB LIED ABOUT
 *   WHICH STORES EXISTED. Two small repairs to the same gap, both found on 9/4 chasing a Kia
 *   upload that had been correct all along.
 *   (1) GET /valuefact dropped `generated` from its projection. The POST writes it onto every
 *       blob; the read threw it away. So freshness was unanswerable from outside the worker —
 *       the Data Tool's table only shows the file you just dropped, the dashboard has no
 *       incentive view, and a survey script written to answer "is Kia in there?" printed "—"
 *       for every store's date. Now returned, alongside storedCount so the expiry kill-switch
 *       is visible (0 of 110 live reads differently from an empty upload). Additive: `count`
 *       and `incentives` are unchanged, so every existing client behaves identically.
 *   (2) POST rebuilt `valuefact:meta` / `inventory:meta` from the payload alone, so a
 *       single-store upload left the blob claiming the system knew about one store. Per-dealer
 *       keys were always correct — a Kia-only upload cannot touch Toyota's, verified against
 *       live KV — and nothing reads meta today, so this cost nothing. It is still the only
 *       record of what has been published, and it was wrong in the way that would mislead the
 *       first person to open it. Merged now, each store carrying its own generated date.
 *   Builds on v7.69.
 *
 * v7.69: A DIAGNOSTIC THAT CONTRADICTED THE ROW IT WAS WRITTEN BESIDE — AND IT COST A WRONG ANSWER.
 *   Log-line only. No stored field, no response, no behaviour change of any kind.
 *
 *   FOUND IN THE 8/28 WORKER LOGS, which read 129 of 216 comprehension probes as
 *     [COMMIT-COMP] day-lock | NO-CUSTOMER-TEXT | ... |
 *       probe:FAILED the customer has never written anything on this lead
 *
 *   Nothing failed. A customer who has never written a word cannot have named a day or mentioned
 *   an off-brand make, so the absence IS a determinate "none". Every layer already knew this:
 *   extension v9.7.574 returns it WITHOUT spending an API call and marks it vacuous:true with
 *   delta NO-CUSTOMER-TEXT; proxy v7.66 stores `vacuous` — thirty lines above this very log
 *   statement, and with a comment saying it exists so the split can be made STRUCTURALLY rather
 *   than by pattern-matching probeFailReason prose; reporter v1.19 gives it its own tile and keeps
 *   it out of the agreement rate.
 *
 *   This line looked at probeOk alone. A vacuous row carries probeOk:false, so the single most
 *   common state of an ordinary BDC day printed as breakage in the one artefact a human reads.
 *
 *   IT COST EXACTLY WHAT A MISLABEL COSTS. Reading these logs I reported to Gil that ~60% of
 *   probes were failing and proposed adding a precondition to skip them. There was nothing to
 *   skip — v9.7.574 had already done the work, and no network call was ever being spent. The
 *   recommendation was wrong and the log is why. Correcting the label is the whole fix.
 *
 *   The four states are now named distinctly: unreported (pre-v9.7.564) / ok / n/a — nothing to
 *   read (with the detector's own reason, which differs per detector) / FAILED (with its reason).
 *   A genuine failure still reads FAILED; vacuous must never swallow one, and probeOk:true still
 *   wins over a stray vacuous flag. Covered by tests/probe-label.test.js, which slices this
 *   template expression out of the shipped file and evaluates it rather than restating it —
 *   10 assertions, and v7.68 fails 4 of them by name.
 *
 *   NO EXTENSION CHANGE. The extension was correct; it stays at v9.7.603.
 *   Builds on v7.68.
 */
/**
 * v7.61: A REASONING EFFORT THIS PROXY DOES NOT RECOGNISE WAS SILENTLY REPLACED WITH 'low'.
 *   Three changes, all from the GPT-5.6 API guidance.
 *
 *   (1) THE VALIDATION WAS A THREE-VALUE ALLOW-LIST written when three values existed:
 *         (gen.reasoningEffort === 'low' || 'medium' || 'high') ? gen.reasoningEffort : 'low'
 *       GPT-5.6 supports none, low, medium, high, xhigh and max. Anything outside the old three
 *       was swapped for 'low' with NO error and NO log line — so a caller asking for 'none' would
 *       get 'low', see no complaint, and reasonably believe it had shipped. That is the same
 *       silent-substitution shape as v7.60's compKind clamp and v7.58's MIN_CONTENT_CHARS floor,
 *       and it is the third instance this week. The set is now the model's real set, and EVERY
 *       substitution is LOGGED with what was asked for and what was used.
 *
 *   (2) PER-TIER GATING, because the set is not uniform. 'none' and the two new high efforts are
 *       5.6-family features; the fallback and emergency tiers are older models that may reject
 *       them outright, and a 400 on the fallback tier turns a recoverable primary failure into a
 *       SAFE_FALLBACK. Each tier now declares the efforts it accepts, and a request for one a
 *       tier cannot take degrades to that tier's nearest supported value rather than 400ing.
 *
 *   (3) prompt_cache_retention -> prompt_cache_options.ttl, the replacement the guidance names.
 *       v7.42 correctly gated the deprecated field away from Luna, which left it split: the
 *       PRIMARY tier got no retention hint at all while the two older tiers still got the
 *       deprecated field. Both now get the current one in the form their family supports.
 *
 *   NOT ADOPTED, and stated so nobody re-litigates it from the same doc: the Responses API (LP is
 *   single-turn with no tools, so its reasoning-persistence and tool-calling benefits do not
 *   apply), pro mode (the guidance explicitly excludes routine, latency-sensitive, high-volume
 *   work, which is exactly this), and Programmatic Tool Calling (there are no tools).
 *
 * v7.60: THE compKind CLAMP WAS DESTROYING TWO OF THE THREE DETECTORS' ANSWERS. v7.59 made
 *   /commit-comprehension per-detector but left compKind clamped to ['firm','soft','none'] — the
 *   verbal-commit vocabulary, and the only one that existed when the clamp was written. Day-lock
 *   answers with a WEEKDAY ("Saturday") and off-franchise with a MAKE ("Ram"); both fell through
 *   the clamp and were stored as 'none', which is indistinguishable from "found nothing". Every
 *   positive verdict those two detectors ever produced would have been silently recorded as a
 *   negative, and the report would have read them as working-but-quiet rather than broken.
 *   Caught before it bit: v9.7.568's first live rows (log130, 8/22) are all AGREE-NONE, so no
 *   real answer has been lost yet — the clamp only destroys POSITIVES.
 *   FIXED per detector: verbal-commit keeps firm/soft/none exactly; day-lock accepts the seven
 *   weekday names; off-franchise accepts a short alphanumeric make token. Anything unrecognised
 *   still collapses to 'none', so the clamp is still a clamp — it just knows what each detector
 *   is allowed to say. Storage stays bounded and no free-form model text can land in KV.
 *
 * v7.59: /commit-comprehension becomes PER-DETECTOR, for extension v9.7.566 (Phase 3). The
 *   comprehension pass now answers three separate conversational-fact questions — verbal-commit,
 *   day-lock and off-franchise — each with its own kill switch and its own authoritative flag, so
 *   one KV row per generation per detector rather than one per generation. `detector` is clamped
 *   to the three known ids; a row without one is stored as 'verbal-commit', which is what every
 *   pre-v9.7.566 row is by construction. Also stores `authoritative` and `sourceUsed` so the
 *   report can separate "the comprehension pass would have disagreed" from "it actually changed
 *   the shipped directive" — those are different questions and only the second carries risk.
 *   Two new deltas: AGREE-FIRED (both readers found the fact) and NO-COMPREHENSION-VERDICT (the
 *   probe produced nothing usable, so there is no comparison). Purely additive; every v7.58 field
 *   is untouched and the /feedback handler is unchanged.
 *
 * v7.58: RESPONSE CONTRACTS. Live, 8/21 15:04-16:02 UTC: 17 requests failed all three tiers
 *   and returned SAFE_FALLBACK. Every one of them was the extension's Phase 2 comprehension
 *   OBSERVER PROBE, not a customer draft — proven, not inferred: all 17 carry
 *   cacheKey=lp_fd4886ea, which is promptCacheKey() of the probe's own system string
 *   ("You extract one fact from CRM notes and answer in JSON..."), computed and matched.
 *   In the same window the 71 real generations (cacheKey=lp_773499b2) were 71/71 OK. The
 *   partition is perfect and no customer draft was ever a fallback.
 *
 *   ROOT CAUSE, and it is this file's: MIN_CONTENT_CHARS. The floor is 150 and it is applied
 *   to every response at every tier. The probe's CORRECT answer is
 *   {"kind":"none","note":null,"quote":null} — 40 characters. A firm verdict carrying a
 *   53-char quote is 89. So every possible correct probe answer was rejected as
 *   "Empty response (finish=stop)", at all three tiers, deterministically. Not a rate limit,
 *   not a quota, not a provider issue, and NOT token starvation — callerMax is shadowed by
 *   spec.tokens on all three tiers, so the logged tokens=300 never reached OpenAI. The models
 *   answered correctly in ~1s and this Worker threw the answer away.
 *
 *   WORSE THAN THE FAILURE: SAFE_FALLBACK_TEXT is valid JSON. The observer JSON.parse'd it,
 *   found no "kind" key, defaulted to kind:'none', and recorded + PERSISTED that as a real
 *   comprehension verdict. All 17 rows in the 8/21 dataset read AGREE-NONE / NO-REGEX-VERDICT
 *   and every one is fabricated: the comprehension pass never ran. Since the 150 floor predates
 *   the observer, this is true of EVERY comprehension row ever collected.
 *
 *   FIX, in two independent layers:
 *   1. `responseContract` on the request. 'draft' (default, and the default for anything
 *      unrecognised or absent — a caller can never weaken the draft path by omission) keeps
 *      MIN_CONTENT_CHARS and hasDegenerateField exactly as they are. 'fact' replaces both with
 *      the floor that actually fits a one-fact answer: it must parse to a non-array object with
 *      at least one own key. isLikelyJson and isParseableJson apply to both — any JSON contract
 *      requires JSON. Contract is logged on the START line so the next occurrence is one grep.
 *   2. A NON-DRAFT contract NEVER receives SAFE_FALLBACK_TEXT. Handing a canned three-field
 *      draft to a caller that asked a yes/no question is what turned a visible failure into
 *      silent fabricated data. It now gets an explicit error envelope with no candidates.
 *
 *   ALSO: _requestId is returned on the SUCCESS envelope, not just the fallback one. Until now
 *   a generation's requestId existed only in these logs, so a /feedback row could never be tied
 *   to the generation it rated — the correlation was genuinely impossible, by one missing field.
 *
 *   /commit-comprehension accepts PROBE-FAILED and stores probeOk, so a dead probe is countable
 *   instead of arriving disguised as agreement.
 *
 *   NOT CHANGED, deliberately: the degenerate-field guard. 4 PRIMARY failures in the same window
 *   were "Degenerate field content" on gpt-5.6-luna with the email field holding a nested
 *   {"subject":...} object — the exact second shape v7.45/7.46 was built for. The guard is
 *   model-agnostic, it FIRED, and FALLBACK rescued all 4. It needs no extension for Luna. The
 *   "…" in those log lines is DEGENERATE_SAMPLE_CHARS truncating the log, not the model
 *   truncating its output.
 *
 * v7.57: /commit-comprehension accepts the NO-REGEX-VERDICT delta and stores regexRan, for
 *   extension v9.7.563. A row where the verbal-commit regex was gated off entirely is not a
 *   disagreement and must not be counted as one — log121's only two DISAGREE rows were exactly
 *   that, a stale verdict from a previous lead read as if it were current. Purely additive.
 *
 * v7.56: /commit-comprehension stores the NOTE TYPE on both sides (regexNoteType /
 *   compNoteType) plus the per-type read counts, for extension v9.7.560 which widened both
 *   readers from [CALL NOTE] to [CALL NOTE] + [NOTE]. Clamped to the two known tags so an
 *   arbitrary string cannot be stored. A type tag is not content and carries no PII — the
 *   v9.7.489 posture is unchanged. Purely additive; every v7.55 field is untouched.
 *
 * v7.55: POST /commit-comprehension — durable storage for the Phase 2 comprehension observer
 *   (extension v9.7.559). The observer exists to answer "how often do the regex and the
 *   comprehension pass disagree, and in which direction" off live traffic; console-only logging
 *   could never produce a sample. Same validation discipline, same KV namespace and the same
 *   90-day TTL as POST /feedback, and the same v9.7.489 locator-only privacy posture — CRM record
 *   locators so a row can be opened in VinSolutions, never contact data and never note text. The
 *   ONE exception is narrow and deliberate: an UNVERIFIED comprehension quote is stored (capped
 *   at 300 chars) because that string is model-generated and by definition is not in the lead, so
 *   a QUOTE-FABRICATED row could not otherwise be audited at all. Verified quotes are never
 *   stored — the note they came from is already in the CRM.
 *
 * v7.54: byDay gains incomplete / engaged / engagedShippedRate / engagedFirstTryRate, so a per-day
 *   series can be drawn on the SAME denominator as every tile and bucket. byDay's posRate has
 *   always been shipped/total, while aggregate() and _bucketRates() moved to shipped/engaged in
 *   v7.50 (engaged = total - abandoned - incomplete) — a session that never rendered a draft, or
 *   rendered one nobody used, is not a quality failure and does not belong in a quality
 *   denominator. The mismatch is not cosmetic: on 8/15 the same rows read 70% on the total basis
 *   and 86% on the engaged basis, so a trend line and the tile above it disagreed by 16 points.
 *   byDay also never emitted `incomplete` at all, so a consumer could not compute engaged itself
 *   even if it wanted to. posRate/shippedRate/firstTryRate are LEFT AS THEY ARE for any existing
 *   consumer; the engaged pair is added beside them.
 *
 * v7.53: top-level implicitDown, so a renderer can disclose the split it is asked to make.
 *   aggregate() has emitted explicitUp / explicitDown / implicitUp since v7.49 and the per-bucket
 *   split since v7.51, but the top level never carried implicitDown — the one number a tile needs
 *   to say "0 explicit, 27 regenerated or chipped then left unsent". A renderer could derive it as
 *   ratings.down - explicitDown, but the reporter Worker emits it directly (v1.8) and the two
 *   aggregations are supposed to agree field-for-field; a consumer reading one and then the other
 *   should not find the disclosure present in one and absent in the other. /feedback/range's byDay
 *   rows gain it too, beside the explicitUp/explicitDown/implicitUp they already carry.
 *   CONTEXT — THIS IS NOT THE 8/15 DASHBOARD BUG. The live dashboard showed EXPLICIT 👎: 27 on a
 *   day with zero explicit thumbs; the fix for that is in the DASHBOARD's renderer, which is not
 *   in this Worker (this Worker serves no HTML) and not in this repo. aggregate() already returns
 *   explicitDown: 0 for that day — verified against the real 35-row export in
 *   tests/dashboard-explicit-down.test.js. This change only removes the last reason a renderer
 *   would have to compute anything itself.
 *
 * v7.52: retroactive normalisation of pre-v9.7.541 'abandoned' rows that carry no meta — they
 *   never rendered a draft, so they re-render as 'incomplete'. Applied in aggregate() AND in the
 *   /feedback/range byDay loop, which counts raw entries itself. Mirrors reporter v1.11.
 *
 * v7.51: per-bucket explicit/implicit down split (byStore/byPersona/byLeadSource/byFlag), so a
 *   renderer's 👎 column can stop merging a thumbs-down with a regen-then-abandoned session.
 *   Mirrors reporter v1.10.
 *
 * v7.50: mirrors reporter v1.9 — 'incomplete' (extension v9.7.541) excluded from every quality
 *   denominator; adds produced/usedRate. A session that never rendered a draft is a generate
 *   reliability signal, not a rejection.
 *
 * v7.49: EXPLICIT/IMPLICIT SPLIT surfaced from aggregate(), plus 'abandoned' recognition.
 *
 *   THE BUG, reproduced against two real production days. Any tile labelled "EXPLICIT" that
 *   renders ratings.up overstates by the entire implicit-copy count. ratings.up was never an
 *   explicit number: the extension's _lpFeedbackDeriveRating returns 'up' for an explicit
 *   thumbs-up AND for a copied-as-is draft, separated only by `signal`. So
 *   ratings.up === implicit_copy + explicit_up, by construction, every single day.
 *     8/8:  implicit_copy 244 + explicit_up 5  -> ratings.up 249  (Daily Report tile: 249)
 *     8/10: implicit_copy 445 + explicit_up 63 -> ratings.up 508  (Daily Report tile: 508)
 *   The live KV dashboard renders the same blended number but discloses it ("508 (+445 implicit
 *   copy)"); the 8AM Daily Report shows it bare. The arithmetic is identical in both -- this is
 *   one upstream ambiguity surfacing in two renderers, not two independent rendering bugs.
 *
 *   THE SECOND-ORDER PROBLEM, which is why the fix belongs here and not in a template: a
 *   renderer could infer the true count as (signals.explicit - ratings.down). That identity
 *   holds only while EVERY 'down' is explicit -- true until now purely because the implicit
 *   rejection paths were unreachable. Extension v9.7.540 makes them reachable, so that
 *   subtraction begins undercounting explicit ups the day the fleet updates. A renderer-side
 *   fix built on it would break silently and look correct.
 *
 *   CHANGES, all additive -- no existing field changes value or disappears, so the current
 *   Daily Report and KV dashboard keep working untouched until their templates are updated:
 *     - explicitUp / explicitDown  true thumb counts; use these for any "EXPLICIT" tile
 *     - implicitUp                 the copied-as-is count that was being folded in
 *     - ratings.abandoned          extension v9.7.540's rating for a generate never used;
 *                                  previously landed in `total` but in no bucket, silently
 *                                  deflating every rate
 *     - engaged / engagedShippedRate / engagedFirstTryRate
 *                                  abandoned-excluded basis, reproducing the pre-v9.7.540
 *                                  denominator so an existing chart series does not appear to
 *                                  collapse on fleet-update day. shippedRate/posRate/
 *                                  firstTryRate keep the all-rows denominator, which is the
 *                                  honest product metric now that it contains the unused drafts.
 *     - byDay gains abandoned / explicitUp / explicitDown / implicitUp
 *     - per-bucket (byStore/byPersona/byLeadSource/byFlag) gains the same abandoned handling
 *       and engaged rates, so per-store totals cannot drift from the top line
 *
 *   RENDERER-SIDE WORK STILL REQUIRED (leadpro-reporter, not in this file): point the
 *   "EXPLICIT 👍" tile at explicitUp, or keep the composite and relabel it with the disclosure
 *   the KV dashboard already carries. Both dashboards must be checked -- they share this
 *   computation.
 *
 *   Verified by tests/worker-aggregate.test.js (18/18) against functions sliced out of this
 *   file: both real days reproduce, the split reconstructs the old blend exactly, the stale
 *   inference is demonstrated failing on a post-v9.7.540 arc, and bucket totals reconcile.
 */
/**
 * Lead Pro — Cloudflare Worker v7.48 (OpenAI)
 *
 * v7.48: LATENCY REVIEW — ONE REAL FIX, ONE INSTRUMENTATION-ONLY CHANGE, AND A RETRACTION.
 *   Prompted by "a few long waits" against the 8/8 log window (13:04-13:19). What the log
 *   actually shows: 3 generations at 4443 / 5094 / 5335ms, feedback at 154-179ms, KV config
 *   reads at ~0ms, zero errors, zero retries, zero SAFE_FALLBACK, finish=STOP on all three.
 *   The worker is healthy. Of a 5309ms request, 4765ms (90%) is the single primary model call
 *   on ~9.4-11.1k input tokens at effort=low, and ~545ms (10%) is the phone-ask classifier.
 *   (1) EDGE CACHE TTL 604800s -> 120s. Unambiguous dead weight, and the one behavioural change
 *       here. edgeCacheKey() hashes today + systemText + userText, and the user prompt embeds
 *       "CURRENT TIME: h:mm AM/PM Central" from an UNROUNDED getMinutes() popup-side (verified
 *       in popup.js: _now_min = String(_cal_now.getMinutes()).padStart(2,'0')). The key turns
 *       over every clock minute, so a 7-day entry is unreadable ~60s after it is written. The
 *       log agrees: 3 MISS, 3 STORED, 0 HIT. 120s preserves the only case the key can serve —
 *       a double-clicked Generate or a retry inside the same minute, which otherwise buys a
 *       second model call — and stops the write amplification.
 *   (2) CLASSIFIER SKIP REASONS ARE NOW LOGGED. They were computed into classifyDiag and never
 *       printed; the only console.log lived in the running branch. That is why one of the three
 *       8/8 generations showed FINAL total == PRIMARY total with no CLASSIFY line and NOTHING in
 *       the log could say which gate skipped it — phoneOnFile false, or both drafts <=20 chars.
 *       The reason was reaching the popup as envelope._classify and dying there.
 *   (3) PHONE-ASK PREFILTER, SHADOW MODE ONLY, ZERO BEHAVIOUR CHANGE. The tempting fix is to
 *       regex-skip the classifier when a draft plainly contains no phone request. Its saving is
 *       ~545ms (measured twice: 5086-4539=547, 5309-4765=544) times the fraction of runs that
 *       could be safely skipped — and that fraction is UNKNOWN. Both runs on record returned NO;
 *       n=2 is not a rate, and the run rate itself was unmeasurable until (2). So the prefilter
 *       computes a verdict and logs agreement with the model, gating nothing. A false skip
 *       reintroduces the exact defect the classifier prevents (asking for a phone number already
 *       on the lead), so the gate ships only once wouldSkip is common AND miss has held at zero
 *       on real traffic. Note the ceiling honestly: CLASSIFIER_PROMPT_PREFIX names "just send the
 *       best one to use" as a positive and it contains no phone word at all — a regex covers that
 *       by a targeted alternative, not by understanding it.
 *   RETRACTED FROM THE PRIOR ANALYSIS: I attributed part of the wait to "6.3s of scrape
 *   stabilisation" from log99's [LP STABILITY DIAG] windowMs:6309. That number measures nothing
 *   of the sort. runStabilityDiagnostic is POLL_INTERVAL_MS=300 x MAX_POLLS=20 = ~6000ms BY
 *   CONSTRUCTION, fire-and-forget, DEV-only, and it starts AFTER the pre-scrape has already
 *   committed — it never blocks a generation and would read ~6300 on a fast lead and a slow one
 *   alike. The related "10.6s panel-warm to START" gap is wall-clock containing the agent
 *   navigating and clicking, not latency. Where the non-worker portion of the wait goes is
 *   therefore UNMEASURED; settling it needs a popup log from the same window or client-side
 *   timing that does not exist yet. Verified offline against the extracted real bytes: 30-case
 *   prefilter corpus (recall 15/15 on phone-ask phrasings incl. all three the classifier prompt
 *   names, 15/15 silent on non-asking drafts), and an edge-key test proving the key changes
 *   across a one-minute boundary and is stable within it. No deploy — worker ships separately.
 * v7.47: REGRESSION IN THE v7.45/7.46 GUARD — not a pre-existing bug; the degenerate-field
 *   guard shipped in v7.45 and extended in v7.46 introduced this, and the version history is
 *   the only reason it was traceable at all. LIVE, all three tiers, 8/6. The daily report
 *   moved against 8/5 in three places at once: completion 99.7% → 98.8%, fallback hits 1 → 13,
 *   failures 5 → 22. Worker logs for 8/6 tabulate 27 tier failures, 26 of them "Degenerate
 *   field content (finish=stop)" — 12 PRIMARY, 8 FALLBACK, 7 EMERGENCY (the 27th was a lone
 *   12s PRIMARY timeout, unrelated and not addressed here). At 21:13-21:15 UTC six consecutive
 *   requests failed all three tiers and shipped SAFE_FALLBACK — the agents got the canned
 *   message instead of a draft. All three models rejecting identically, including gpt-4.1-nano
 *   from outside the GPT-5 family, ruled out model flakiness and pointed at deterministic
 *   input-driven rejection.
 *   ROOT CAUSE: hasDegenerateField treated the three fields inconsistently. voicemail was
 *   explicitly exempted when empty (`.trim().length > 0 &&`); sms and email were not — and
 *   isDegenerateFieldValue returns true on `trimmed.length === 0`. So ANY legitimately empty
 *   sms or email field rejected the ENTIRE response, at every tier, every retry. Real leads
 *   produce exactly that: an SMS-opt-out lead where only email should send, a DNE lead where
 *   only SMS should, a lead with no email on file. Deterministic, which is precisely why the
 *   21:13 retries clustered instead of recovering.
 *   FIX: judge only fields that HAVE content — sms and email are now exempted when empty on
 *   the same terms voicemail already was. An intentionally empty field is a valid scenario,
 *   not a degenerate one. Both bugs the guard exists for are NON-empty (a bare "{", and a
 *   complete {"subject":"..."} object), so this does not weaken it — verified, not assumed.
 *   W2 NOT RE-OPENED: individually-legitimate empties must not add up to a wholly empty
 *   response, so an explicit all-present-fields-empty check now sits in hasDegenerateField.
 *   MIN_CONTENT_CHARS (150) does catch the canonical 36-char {"sms":"","email":"",
 *   "voicemail":""} shape and fires FIRST in guard order — measured, it is the guard actually
 *   doing that work — but it is a total-LENGTH check, so an all-empty response padded past
 *   150 chars by any other key slips it. That padded shape was caught by the old blanket
 *   empty-rejection and would have been re-opened by this fix alone; the new check closes it
 *   at the field layer where it belongs, independent of total length.
 *   DIAGNOSTICS: the failure line was bare "Degenerate field content (finish=stop)", which is
 *   why this took a report-level anomaly to notice and inference to diagnose. It now carries
 *   the offending field name and a whitespace-collapsed sample of the rejected value, HARD
 *   TRUNCATED at 40 chars — these logs are retained and reviewed, and a full email body in a
 *   Worker log is customer content in a place it does not belong. 40 chars is plenty to tell
 *   "" from "{" from '{"subject":...'. For email the sample is taken from the body AFTER the
 *   "Subject: ...\n\n" strip — the same string the guard actually judged, and sampling the
 *   raw value instead would have spent all 40 chars on the subject line. Existing prefix kept
 *   verbatim so anything keyed on "Degenerate field content" still matches.
 *   VERIFIED by extracting the guards from the shipped file and running 13 constructed
 *   payloads before and after: 3 legitimate-empty shapes go REJECTED → ALLOWED, the 5 shapes
 *   the guard exists for (bare brace, complete-JSON body, punctuation-only, 3-char sms,
 *   all-fields-empty) plus the two padded all-empty probes stay REJECTED, and both controls
 *   (all-real, empty-voicemail-only) still pass. 13/13 after, 10/13 before.
 *   WHAT MIGHT BREAK: a tier that returns a genuinely empty sms or email for the WRONG reason
 *   (a reasoning burn that happens to blank one field while filling another) is now allowed
 *   through where it previously fell to the next tier. That is the intended trade — the shape
 *   is indistinguishable from the legitimate opt-out case at this layer, and the wholly-empty
 *   version is still caught. Expect fallback hits and the degenerate-failure count to return
 *   to 8/5 levels; if they do not, the new field/sample suffix says which field and what it
 *   contained, in one line.
 *
 * v7.46: NEAR-MISS on v7.45's length threshold, live incident. [customer]/[rep]
 *   (Community Kia Baytown, 8/5): rawEmail came back as `"Subject: A quick note about your
 *   inquiry\n\n{"subject":"White Telluride Hybrid search"}"` — same failure family as v7.45
 *   (Adhhd Adjjdjd), but this time the model got 3 characters further before aborting, and
 *   v7.45's "starts with {/[ and under 40 chars" rule was a length HEURISTIC standing in for
 *   the real question — is this JSON or prose — so a 43-char body slipped straight past it.
 *   Added a length-independent check alongside the original: if the body starts with {/[ AND
 *   the WHOLE thing parses as complete, valid JSON, it's degenerate regardless of size — real
 *   prose is never valid JSON at any length. Kept the original short-aborted check too: a bare
 *   "{" (the v7.45 case) does NOT parse as valid JSON on its own, so the new check alone would
 *   NOT have caught it — the two conditions cover different halves of the same failure family.
 *
 * v7.45: PER-FIELD DEGENERATE-CONTENT GUARD. Adhhd Adjjdjd (Community Kia Baytown, 2026 Kia
 *   Carnival EX, lead 2061639103, 8/4): rawEmail came back as `"Subject: Your Carnival EX
 *   offer\n\n{"` — the entire body was a single unclosed brace. finish=STOP (the model ended
 *   generation on its own, not a token-limit cutoff), and the outer JSON was syntactically
 *   valid, so it sailed past both existing guards: MIN_CONTENT_CHARS (502 chars total — the
 *   sms field alone carried the length) and isParseableJson (the envelope parses fine; only
 *   one field's VALUE is garbage). W2 (v7.30) caught the all-fields-empty shape; this is the
 *   same failure family at single-field granularity, and needed its own check.
 *   Added hasDegenerateField(text): parses the response, and for sms/email (voicemail too
 *   when present) rejects a field whose content — after stripping "Subject: ...\n\n" for
 *   email — is empty, is made ONLY of braces/brackets/quotes/punctuation/whitespace (the
 *   exact "{" shape above), looks like an aborted nested-JSON open (starts with { or [ and is
 *   under 40 chars — the same shape as the v9.7.511 double-JSON-encoding bug on the extension
 *   side, caught here one step earlier before it ever leaves the Worker), or is under a
 *   field-type floor (25 chars email, 15 sms — both well under any real minimal draft).
 *   Wired into callOpenAI right alongside isParseableJson: on failure, returns ok:false with a
 *   descriptive error and lets the EXISTING cascade do the recovery — no new regen path, no
 *   new cache-exemption tracking to get wrong. A tier that produces a degenerate field is
 *   treated exactly like a tier that produces truncated/unparseable JSON, which already
 *   correctly falls through to the next model and is already excluded from the edge cache.
 *   Deliberately does NOT flag on a short-but-real message (e.g. the single-question
 *   stall-recovery style already in use) — thresholds are floors far below anything seen in
 *   real drafts, not a quality bar.
 *
 * v7.44: STATIC-HEAD CACHE BREAKPOINT — pairs with extension v9.7.521/518, and layered ON TOP
 *   of v7.43 rather than replacing it (v7.43's merge of the /feedback/* KV parallelization and
 *   the D1/D2/D3 defect fixes is untouched and verified still present).
 *   v7.41/42 put the breakpoint at the END of the system message. Correct, but it cached a
 *   SEPARATE prefix per persona/agent/store: live data showed sysChars varying 19,629-22,010,
 *   only 35% of requests warm (43 of 123), ~80 writes bought for ~43 reads — barely net-positive
 *   at the 1.25x write rate. The ~4,449-token static head is byte-identical across every
 *   persona/agent/store/day, but that boundary lived in the extension only as a JS SOURCE
 *   COMMENT, never delivered, so the Worker had nothing to split on. The extension now emits a
 *   sentinel there; splitting on it gives every request ONE shared prefix.
 *   Integrated with v7.42's D2 fix: the split sets _bpApplied, so prompt_cache_options stays
 *   bound to whether a breakpoint actually attached. D1's retention gating is untouched.
 *   SENTINEL IS STRIPPED on FALLBACK/EMERGENCY, which do not take the splitting path — without
 *   that it would ride into the system prompt as literal junk on the degraded path (caught in
 *   testing on the extension-side build before ship).
 *   BACKWARD COMPATIBLE BOTH WAYS: no sentinel falls back to v7.41/42 end-of-system behaviour,
 *   so Worker and extension deploy in either order. Guards the 1,024-token minimum.
 *   Expect the WARM RATE to rise above 35%; per-request cached_tokens share stays bounded by the
 *   same ~22-49% ceiling (system tokens over total) since the per-lead prompt dominates.
 * v7.43: MERGE — two independent lineages had both been tagged v7.41 off the same v7.40 base
 *   and diverged without either seeing the other: (a) this file's v7.41/v7.42, the GPT-5.6
 *   explicit-cache-breakpoint work plus its v7.42 defect fixes (D1/D2/D3, external review);
 *   (b) a separate v7.41 that parallelized the three /feedback/* KV read loops
 *   (/feedback/range, /feedback/summary, /feedback/drafts) — each was doing one `await get()`
 *   per key in series, which on a real diagnostic pull (8/1, 7-day range) was 1,564 chained
 *   gets and 17.4s wall time (a same-shape call the day before hit 20.4s and got canceled
 *   client-side). This version has BOTH: the cache-breakpoint/D1-D2-D3 work untouched, and the
 *   KV gets in all three /feedback/* handlers now `Promise.all(page.keys.map(key =>
 *   env.LEADPRO_LICENSES.get(key.name)))` per page instead of the serial loop. Deploying either
 *   sibling alone would have silently regressed the other's fix — verified this file has both
 *   before shipping. Nothing else from either lineage was touched.
 *
 * v7.42: THREE DEFECTS IN v7.41's BREAKPOINT WORK (external review). v7.41's diagnosis and
 *   core fix are correct and stand — this only closes gaps around them.
 *   (1) MUST-FIX: prompt_cache_retention was still sent UNCONDITIONALLY, including to Luna,
 *       where it is DEPRECATED. v7.41 carefully gated the 5.6-only fields away from older
 *       models but missed the same trap in the other direction. Now pre-5.6 tiers only.
 *   (2) prompt_cache_options.mode='explicit' was set independently of whether a breakpoint
 *       actually got attached. Since a request with no explicit breakpoint does not use
 *       prompt caching AT ALL, any future change to the message shape would have silently
 *       disabled caching for the primary tier, indistinguishable from a cold start. The two
 *       are now bound together, with a warning on the fallback path.
 *   (3) The classifier's prompt_cache_key/retention are inert (~100-token prefix, well under
 *       the 1,024 minimum, and the variable text precedes the suffix). Documented, not
 *       deleted, so they are not later mistaken for working caching.
 *   NOT CHANGED — needs measurement first: promptCacheKey() returns ONE key fleet-wide. The
 *   docs cap a single key at ~15 requests/minute before requests start missing cache. The
 *   v7.39 "coarse is correct" reasoning still holds (hashing the full prompt remains a
 *   regression); the fix, if the rate warrants it, is partitioning into a SMALL fixed number
 *   of keys by a stable dealerId/agent hash — all still sharing the identical static head.
 *   Log per-key request rate before touching it.
 *
 * v7.41: GPT-5.6 PROMPT CACHE BREAKPOINTS — we were not set up for 5.6's caching semantics,
 *   and this CORRECTS a wrong conclusion I gave earlier. GPT-5.6 caches at BREAKPOINTS and,
 *   unlike earlier models, does NOT fall back to the longest matching unmarked prefix. The
 *   default implicit breakpoint sits on the LATEST user message — for us the ~8-9k-token
 *   per-lead prompt — so the entire [system+user] had to match byte-for-byte to hit. That
 *   exactly explains the bimodal pattern the v7.39 instrumentation captured: 91-99% cached on
 *   an immediate identical repeat of the same lead, a hard 0% on every distinct lead, never
 *   partial. I attributed that gap to cache RETENTION and told Gil the prompt layout was fine
 *   and not worth touching. Wrong on the cause: it was the missing breakpoint. The layout
 *   advice happened to stay correct, but for the wrong reason.
 *   COST, not just missed savings: on 5.6 cache WRITES bill at 1.25x the uncached input rate.
 *   With the implicit breakpoint at the end of a volatile prompt, we were likely writing a
 *   ~13k-token prefix on most requests that could never be read again — a real regression
 *   introduced by the Luna switch, invisible because cache_write_tokens was never logged.
 *   CHANGES: (1) explicit prompt_cache_breakpoint at the end of the system message (~4,449
 *   tokens, comfortably over the 1,024-token minimum); (2) prompt_cache_options.mode='explicit'
 *   to disable the implicit breakpoint so we stop paying to write the per-lead suffix;
 *   (3) cache_write_tokens now logged alongside cached_tokens, so writes can be weighed against
 *   reads — high writes with low reads would mean the breakpoint is misplaced.
 *   GATING TRAP, worth stating explicitly: prompt_cache_options and prompt_cache_breakpoint are
 *   REJECTED WITH 400 by pre-5.6 models. The existing spec.gpt5 flag is TRUE for gpt-5.4-nano
 *   too, so using it as the gate would have 400'd the FALLBACK tier during exactly the
 *   incidents where the fallback is needed. Added a separate per-tier cacheBreakpoints flag set
 *   only on Luna; both older tiers receive a byte-for-byte unmodified payload.
 *   REGEN BONUS: the regen call sends systemText + REGEN_CONSTRAINT_TEXT concatenated. The
 *   system message is split into two blocks with the breakpoint after the BASE system text, so
 *   a regen now reads the SAME cached prefix as the original call instead of writing a second
 *   near-identical one.
 *   VERIFIED by simulating payload construction for all three tiers and both call paths: Luna
 *   normal gets one system block with the breakpoint and an untouched user message; Luna regen
 *   gets two blocks with the breakpoint after the base system text and NOT on the constraint,
 *   with block 0 byte-identical to the normal call's system text (so the prefix is shared);
 *   fallback and emergency get no prompt_cache_options and a plain-string system message.
 *   NOTE: prompt_cache_key is unchanged and is now REQUIRED on 5.6 for the reliable matching —
 *   the coarse 200-char key remains correct (it routes all traffic to one backend). Per-key
 *   traffic guidance is ~15 req/min; our peak hour measured ~4.75/min, so a single key is fine.
 *   Expect cached_tokens to rise from ~15-20% toward the ~34% structural ceiling (system tokens
 *   over total), NOT to 100% — the per-lead prompt legitimately dominates and is uncacheable.
 * v7.40: TIMEOUT-FLOOR CORRECTION from an external code review (finding S3). Both cascade
 *   admission gates checked `remaining < MIN_TIMEOUT_MS` (2500) but the very next line computes
 *   `Math.min(spec.timeout, remaining - TIMEOUT_SLACK_MS)` — so a tier admitted at exactly
 *   remaining==2500 actually ran with a 2200ms timeout, 300ms below the floor the gate was
 *   expressing. Fixed in the main cascade (789) and the regen path (848) to gate on
 *   MIN_TIMEOUT_MS + TIMEOUT_SLACK_MS. Re-verified worst case is unchanged: 12000 + 8000 + 3700
 *   = 23700ms of the 24000ms budget, all three tiers intact. Cosmetic in practice, but the gate
 *   now means what it says. No other v7.39 behavior touched.
 * v7.39: LUNA TUNING PASS, driven by the first full day of real v7.38 traffic (7/31, 1516
 *   requests). Four changes:
 *   (1) TIMEOUT REBALANCE — the 10s primary timeout had become the binding constraint. Luna's
 *       measured PRIMARY-call latency that day: median 4815ms, P95 8180ms, P99 9615ms, max
 *       9798ms — the tail was landing within ~200-400ms of the ceiling, so most of that day's
 *       27 fallback hits were requests still working that would have returned shortly after.
 *       Under the previous primary (gpt-5.4-nano, faster) 10s was comfortable; under Luna it
 *       was marginal. Primary 10000→12000ms. Fallback 10000→8000ms, which is REQUIRED, not
 *       incidental: at 12000+10000 the worst case leaves only 2000ms of the 24000ms budget,
 *       below MIN_TIMEOUT_MS (2500), and the emergency tier would be SKIPPED entirely.
 *       Verified by simulating the actual cascade arithmetic — worst case is now
 *       12000+8000+3700 = 23700ms with all three tiers intact, and both of the day's tail
 *       figures (9615ms, 9798ms) now complete on primary instead of timing out.
 *   (2) EMERGENCY TIER BACK OUT OF THE GPT-5 FAMILY — gpt-5.4-mini → gpt-4.1-nano, restoring
 *       the cross-family backstop v7.38 knowingly gave up. 7/31 produced the first real
 *       evidence it matters: at 17:06 UTC four requests failed across ALL THREE tiers in
 *       73-243ms each — far too fast to be timeouts, consistent with a 429 or a provider-side
 *       event hitting one model family at once. gpt-4.1-nano is NOT a reasoning model
 *       (gpt5:false, temperature restored to 0.3), so its 2000-token budget carries no
 *       reasoning-token overhead — ample for the ~400-token JSON payload.
 *   (3) FAILURE DIAGNOSTICS — callOpenAI now returns the HTTP status on non-ok responses and
 *       the cascade FAIL log line includes it. The 17:06 event was undiagnosable from the
 *       daily report because only tier and latency were recorded, making a rate-limit and a
 *       5xx indistinguishable from a timeout. The next occurrence will name itself.
 *   (4) TRUNCATION GUARD — isLikelyJson() only inspects the FIRST character, so a response cut
 *       off mid-object still starts with '{' and passed as ok:true; the malformed JSON then
 *       failed to parse downstream rather than falling through to the next tier — the worst
 *       place to discover it, since emergency has nothing behind it. Added isParseableJson()
 *       (full JSON.parse, tolerates ```json fences) applied regardless of finish_reason, since
 *       a model can also emit malformed JSON on a clean STOP. Verified against a real truncated
 *       payload (old check passed it, new one rejects), valid JSON, fenced JSON, and prose.
 *   (5) CACHE SPLIT INSTRUMENTATION — logCacheHit() now logs sysChars/userChars, an estimated
 *       system-token count, the per-request ceiling (sysTokens/total), cachedOfSys (what share
 *       of the system prompt actually came back cached), and the routing key in use. The bare
 *       cached/total line could not distinguish "the shared prefix caches fine, the user prompt
 *       just dominates" (expected, unfixable, ~28-34% ceiling) from "the prefix is not being
 *       RETAINED" (TTL/backend affinity — a different problem). Those look identical as a low
 *       percentage and were being told apart by reading extension source rather than by data.
 *       A cachedOfSys near 100% on warm requests confirms the boundary is where the static
 *       read predicted; persistently ~0% with a stable key points at retention instead. Also
 *       labels the legitimate >100% case (an identical repeat caches past the system prompt
 *       into the user message — observed live 7/31 21:48, 0/9733 then 9730/9733 twenty-eight
 *       seconds later) so it is not misread as an arithmetic bug. Token counts are prorated
 *       from character share rather than re-tokenized — exact enough for the boundary question,
 *       and no tokenizer dependency for a log line. Backward compatible: called without the new
 *       arguments it emits exactly the old line. Diagnostic only, zero behavior change.
 *   CACHE-KEY CHANGE MADE, THEN REVERTED BEFORE DEPLOY — worth recording because the reasoning
 *   was backwards. I changed promptCacheKey() to hash the FULL system prompt, on the theory
 *   that personas sharing opening boilerplate were wrongly collapsing onto one key, and
 *   "verified" it by demonstrating exactly that collapse. Measuring the real prompt layout
 *   showed the collapse is the DESIGN: prompt_cache_key is a ROUTING hint, and what every
 *   request shares is buildSystemPrompt's ~4,449-token static head — byte-identical across
 *   every persona, agent, store and day (the extension marks the split point itself:
 *   "VARIABLE SUFFIX (changes per persona/agent/store — cache boundary here)"). A 200-char
 *   sample lands wholly inside that static head, so all traffic keys alike and routes to the
 *   same backend, keeping the shared prefix warm. Hashing the full prompt would have varied
 *   the key per persona/agent/store, scattering requests and making the shared head COLD more
 *   often — a regression, not a fix. Reverted; the original coarse key stands.
 *   CACHE HEADROOM, measured rather than assumed: the static head is ~4,449 of ~13,230 prompt
 *   tokens, so the structural ceiling is ~34%, against ~15.4% observed — the gap is cache
 *   RETENTION (TTL/backend affinity), not prompt layout. Reordering the user prompt would NOT
 *   help: the prefix already diverges upstream at the system prompt's variable suffix, so
 *   everything in the user message is past the break regardless of its order. Closing that gap
 *   properly would mean moving persona/agent/store out of the system prompt entirely so the
 *   whole system message is static — a load-bearing change (IDENTITY LOCK, persona voice) for
 *   roughly $5-6/month of token spend. NOT RECOMMENDED on that trade; documented so the next
 *   person does not re-derive it.
 *
 * v7.38: MODEL CASCADE UPDATED — primary gpt-5.4-nano → gpt-5.6-luna (Gil: "the price
 *   reduction on Luna makes this the best option"). Full cascade: primary gpt-5.6-luna,
 *   fallback gpt-5.4-nano (demoted from primary, proven workhorse), emergency gpt-5.4-mini
 *   (promoted from fallback). NOTE: this puts all three cascade tiers in the GPT-5 family —
 *   the previous emergency tier (gpt-4.1-nano) was deliberately a DIFFERENT family specifically
 *   as a backstop against the documented v7.30/W2 "GPT-5-family reasoning-burn failure shape"
 *   (empty/degraded output across an entire model family at once). That cross-family safety
 *   net is gone from this cascade as of this version — flagged to Gil before shipping, his
 *   call to proceed on the cost case. gpt-4.1-nano remains CLASSIFIER_MODEL (unchanged, binary
 *   YES/NO classification is a different failure surface). Emergency tier keeps the tighter
 *   token/timeout budget (2000/5000ms) that "last resort, most of TOTAL_BUDGET_MS already
 *   spent" implies, rather than inheriting gpt-5.4-mini's prior fallback-tier numbers
 *   (3500/10000ms) — a judgment call, not something Gil specified; worth a look if it feels
 *   off in practice.
 *
 * v7.37: License key validation is now case/whitespace-normalized (trim + uppercase) at the
 *   single choke point (validateLicenseRecord) instead of nowhere at all. Confirmed real gap
 *   from a live incident: Gil provisioned a fresh key for a new agent
 *   and it was rejected as "not recognized" on her login attempt. Provisioned
 *   keys are always uppercase (the /provision-license charset is A-Z/2-9 only), but the KV
 *   lookup (env.LEADPRO_LICENSES.get) is an exact case-sensitive string match, and nothing —
 *   not the client login form, not this function — ever normalized the entered key. A
 *   lowercase-typed (or copy-paste-with-whitespace) entry of a genuinely valid key silently
 *   failed as "License not found." Also fixed the /validate-license agentEmail write-back,
 *   which was writing under the RAW un-normalized request value instead of the key that
 *   actually matched — on a case-mismatched login this created a stray duplicate KV entry
 *   instead of updating the real record. Paired client-side fix (extension v9.7.471/466):
 *   the login screen's license-key placeholder said "LMPRO-XXXX-XXXX-XXXX," a stale format
 *   that never matched what /provision-license actually generates ("LP-XXXXXXXX") — likely
 *   contributing to agents second-guessing or reformatting a correct key. Verified the
 *   normalization against 5 input variants (exact, lowercase, mixed case, trailing space,
 *   leading/trailing whitespace) — all now resolve correctly.
 *
 * v7.36: /appointment-invite now enforces REQUIRE_LICENSE — it was the ONE route with no
 *   licenseKey check (open relay for dealership-branded invite emails via Resend to anyone
 *   with the URL). Mirrors the exact /generate and /feedback enforcement pattern, including
 *   the fleet-readiness console log while the flag is off, so pre-v9.7.462/457 extension
 *   builds are visible in logs before the flip. Extension side shipped in v9.7.462/457
 *   (payload wrapped in _lpAttachLicense). DEPLOY ORDER: this Worker is safe to deploy NOW
 *   (flag off = today's behavior + logging); flip REQUIRE_LICENSE='true' only after the
 *   fleet is confirmed on v9.7.462/457 — at that moment all three routes (/generate,
 *   /feedback, /appointment-invite) enforce together. NOTE: /validate-license and
 *   validateLicenseRecord (active/expired/Director-key checks) already existed — auth.js's
 *   client call in v9.7.462/457 lands on the real route immediately; its 404 fail-open
 *   never triggers against this Worker.
 *
 * v7.35: GET /valuefact accepts an optional ?year=YYYY param, narrowing returned incentive
 *   lines to that model year (companion to the extension's client-side _lpYearFilterIncentives
 *   fix — Toyota confirmed running 2025 AND 2026 Tundra incentives simultaneously, with year
 *   previously invisible to the client-side matcher's tokenizer). Fully backward-compatible:
 *   omitting ?year reproduces today's exact behavior; lines with no year tag (pre-migration KV
 *   data) always pass through regardless of the requested year. Nothing calls this with ?year=
 *   yet — safe to deploy ahead of the extension update that will start sending it.
 *
 * v7.34: Reminder alarms (from v7.33) now include the vehicle when known — "your 2026
 *   CR-V appointment tomorrow" instead of a generic nudge. Falls back to no vehicle
 *   phrase if vehicleText wasn't supplied.
 *
 * v7.33: Added VALARM reminders (1 day + 1 hour before) directly into the appointment
 *   invite .ics — guaranteed to fire on the customer's calendar regardless of their own
 *   app's default reminder settings, rather than relying on client-side defaults.
 *
 * v7.32: Fixed InvalidCharacterError on real sends — buildICS's SUMMARY line used a
 *   Unicode en-dash, which raw btoa() cannot encode (Latin1-only). Replaced with a
 *   UTF-8-safe base64 encoder (utf8ToBase64) and swapped the en-dash for a plain hyphen.
 *   Root cause confirmed via live Worker logs (InvalidCharacterError on first real send).
 *
 * v7.31: APPOINTMENT INVITE. New POST /appointment-invite endpoint — generates an .ics
 *   calendar attachment for a booked appointment and emails it to the customer via Resend.
 *   Logs each send to LEADPRO_LICENSES KV under invite:<leadId>:<ts> (90-day TTL, mirrors
 *   feedback: pattern). Sender: appointments@notify.mycommunityauto.com (verified domain).
 *   Requires secret: RESEND_API_KEY.
 *
 * v7.30: FINAL-AUDIT FIX BATCH — worker side of the Fable 5 last-chance audit (W1/W2/W3/W5/W6).
 *   W1  A positively-flagged phone-ask draft can no longer be edge-cached. The store condition was
 *       (i===0 && !regenerated); when the classifier flagged a draft and the regen then FAILED
 *       (timeout/budget) — or the classifier itself errored — regenerated stayed false and the
 *       known-bad draft was cached for 7 days, served on every HIT with the classifier never
 *       running again. New `flagged` / `classifyFailed` trackers gate the cache.put.
 *   W2  Degraded-response guard restored: MIN_CONTENT_CHARS 2 → 150. An empty-fields JSON
 *       ({"sms":"","email":"","voicemail":""}, 38 chars) passed isLikelyJson, shipped with finish
 *       STOP, and rendered three empty boxes with no error and no tier fallback — the known
 *       GPT-5-family reasoning-burn failure shape. A real minimal draft is always well over 150.
 *   W3  AUTH. All /feedback/* GETs (summary, range, drafts — drafts contains customer PII) now
 *       require a DIRECTOR key via ?key= or X-LP-Key header, enforced immediately (only the
 *       director queries these). POST /generate and POST /feedback require a valid licenseKey in
 *       the body when env.REQUIRE_LICENSE === 'true' — DEPLOY ORDER: ship extension v9.7.377/379
 *       (which attaches the key) to the whole fleet FIRST, then flip the flag; until then the
 *       worker logs missing keys for fleet-readiness visibility without rejecting. The /feedback
 *       KV key now uses a SERVER timestamp (attacker-chosen ts+id could overwrite entries;
 *       client ts is preserved in the value). X-LP-Key added to CORS allow-headers.
 *   W5  CENTRAL-day basis (same class as the cross-midnight reporter bug, fixed once in v7.29 for
 *       /feedback/drafts only): edgeCacheKey daily rotation, GET /valuefact expiry comparison,
 *       and syncValueFacts expiry filtering all moved from UTC-today to centralTodayStr() —
 *       incentives no longer die at 7 PM CT on their last (month-end-critical) evening.
 *   W6  (a) Cron valuefact blob keeps the MAX line expiry instead of MIN — one incentive expiring
 *       tomorrow no longer suppresses the store's entire fact set; tradeoff: a single line can
 *       linger ≤24h past its own expiry until the daily cron heals it (better failure mode).
 *       (b) Same-key clobber guard: the cron now skips a dealer whose valuefact blob is a
 *       same-day Data Tool upload (v7.26 shape, has .incentives) instead of silently overwriting
 *       it. (c) /list-licenses filters feedback:* keys out of its unprefixed list() — with 90-day
 *       feedback retention it was parsing feedback objects as "licenses" and burning ~1000 KV gets.
 *
 * v7.29: GET /feedback/drafts is now CENTRAL-day aware. Keys carry a UTC timestamp, so a Central
 *   calendar day spans a UTC window crossing two UTC dates (e.g. CDT 6/15 = UTC 6/15 05:00 →
 *   6/16 05:00) — which is why a late-evening pair captured at 9:52 PM CT landed under 2026-06-16.
 *   The endpoint now resolves date= as a Central day (DST-correct via America/Chicago), lists both
 *   overlapping UTC-date prefixes, and filters to the exact instant window, so you query the day you
 *   mean with no UTC math. Response gains "tz":"America/Chicago". ONLY this endpoint changed; the
 *   reporter cron and the summary/range endpoints stay on their existing UTC basis (unchanged).
 *
 * v7.28: 👎/correction draft capture (read + store side). Pairs with extension v9.7.311.
 * v7.26: Data Tool uploads (inventory + valuefact, model-keyed incentives w/ per-line expiry).
 * v7.25: Tier-B value-fact store + daily CSV sync cron.
 * v7.24: Phone-ask regen is a surgical EDIT, not a blank-slate rewrite.
 * v7.23: Per-request reasoning effort (COMPLEXITY ROUTER).
 * v7.22: HONEST QUALITY METRICS in feedback aggregation (shipped/firstTry/down).
 *
 *   (v7.78) MOVED DOWN ONE RUNG for GPT-6 Luna (Gil, 9/23). Each model keeps its own settings;
 *   the tier timeouts stay where the 24000ms budget needs them.
 *   primary    — gpt-6-luna     (12s timeout; no production latency yet — /perf will show it)
 *   fallback   — gpt-5.6-luna   (8s timeout — the budget slot; its P99 as primary was ~9.6s)
 *   emergency  — gpt-5.4-nano   (cap 8s, its own figure; the budget clamps it to 3.7s in the worst
 *                                case). NOTE: all three tiers are now reasoning models — the
 *                                cross-family, non-reasoning backstop v7.39 restored is gone again.
 *   classifier — gpt-4.1-nano   (binary YES/NO, fastest cheapest — unchanged)
 *
 * Secrets:    OPENAI_API_KEY (required)
 *             DIRECTOR_KEYS  (optional — comma-separated dev fallback keys)
 *             RESEND_API_KEY (required for /appointment-invite — v7.31)
 * KV (req.):  LEADPRO_LICENSES   — agent license records
 * KV (opt.):  LEADPRO_REGISTRY   — source registry storage
 */

const OPENAI_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

const REASONING_EFFORT = 'low';
const VERBOSITY        = 'low';

// (v7.61) The efforts GPT-5.6 actually supports, weakest to strongest. Ordered so a tier that
// cannot take a requested effort can degrade to its nearest supported neighbour rather than 400.
const EFFORT_LADDER = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
// What each tier will accept. Deliberately per-tier: 'none' and the two high efforts are
// 5.6-family features, and a 400 on the FALLBACK tier is worse than a weaker answer — it turns a
// recoverable primary failure into a SAFE_FALLBACK for the caller.
const TIER_EFFORTS = {
  // (v7.78) GPT-6 Luna's model page: "reasoning.effort supports none, low, medium (default), high,
  // xhigh, and max" — the same six as 5.6 Luna.
  'gpt-6-luna':              ['none', 'low', 'medium', 'high', 'xhigh', 'max'],
  'gpt-5.6-luna':            ['none', 'low', 'medium', 'high', 'xhigh', 'max'],
  // (v7.62) 'none' ADDED. The GPT-5.4 guidance states that 5.4 supports 'none' as its lowest
  // reasoning effort and that it is the DEFAULT for the family; the parameter-compatibility note
  // contrasts 5.4/5.2 against "older GPT-5 family model such as gpt-5, gpt-5-mini, or gpt-5-nano",
  // placing 5.4-nano in the newer group, and the migration table maps gpt-4.1-nano -> gpt-5.4-nano.
  // WHY THIS MATTERED: the probes ask for 'none' (v9.7.571). With 'none' missing from this list the
  // resolver degraded them UPWARD to 'low' on the fallback tier — the probe paid for reasoning it
  // had explicitly declined, on the slow path, exactly when the primary had already failed.
  // WHY WIDENING IS SAFE HERE, since this is an inference from a doc and not a measurement: an
  // unsupported value returns 400, 400 is NOT in the fatal set (401/403/404), so the ladder simply
  // continues to the emergency tier. The cost of being wrong is one fast wasted call, and
  // resolveEffort logs the substitution either way. It is one list entry to revert.
  'gpt-5.4-nano-2026-03-17': ['none', 'low', 'medium', 'high'],
  // (v7.78) Not in the cascade any more. Kept so that putting it back is a one-line change to
  // MODEL_CASCADE and nothing else.
  'gpt-4.1-nano':            [],     // not a reasoning model; the field is not sent at all
  'gpt-4.1-mini':            [],     // (v7.87) the emergency tier through v7.93; not a reasoning model. OpenAI shuts it down 1/14/2027.
  // (v7.94) The emergency tier and the phone-ask classifier. The same list as 5.4-nano, its sibling. Its cascade row pins
  // fixedEffort 'none', so in practice it is only ever sent 'none'.
  'gpt-5.4-mini':            ['none', 'low', 'medium', 'high']
};
// Resolve a requested effort for one model. Returns the effort to send plus WHY, so the caller
// can log a substitution instead of performing one invisibly.
// (v7.63) TIER-AWARE ESCALATION — this is the guard that v9.7.219 did not have.
// v9.7.219 removed a complexity reasoning router because "medium reasoning blew through the
// entire cascade — PRIMARY timing out at 10000ms, FALLBACK also timing out, leads landing on
// SAFE_FALLBACK after 23s". The root cause was NOT that medium is too slow for the primary tier.
// It was that the elevated effort was applied to EVERY tier, so when the primary timed out the
// fallback was ALSO reasoning hard and timed out behind it, and the emergency tier could not
// cover a 23-second hole. An expensive draft became no draft at all.
//
// THE RULE: an effort ABOVE the baseline is a request for the PRIMARY tier to think harder. It is
// never applied to the recovery tiers, which exist to return something quickly after the primary
// has already failed. An effort AT OR BELOW the baseline (the probes' 'none') still applies
// everywhere, because it makes the recovery tiers faster, not slower.
//
// So a regen gets ONE high-effort attempt on the full primary budget; if that times out, the
// fallback answers at 'low' and the agent gets a real draft. The v9.7.219 failure mode is
// structurally unreachable: a slow escalation costs latency, never a SAFE_FALLBACK.
function isEscalation(want) {
  const b = EFFORT_LADDER.indexOf(REASONING_EFFORT);
  const w = EFFORT_LADDER.indexOf(String(want || '').toLowerCase());
  return w > b && b >= 0;
}
function resolveEffort(model, requested, tier) {
  const want = String(requested || '').toLowerCase();
  const supported = TIER_EFFORTS[model];
  // ORDER MATTERS. The "tier takes no reasoning_effort" test comes FIRST: an earlier draft of this
  // function ran the escalation clamp above it and so returned 'low' for the non-reasoning
  // emergency tier — reintroducing, one layer up, the exact bad-field-on-a-non-reasoning-model
  // failure that v7.61 added this table to prevent. Caught by the suite, not by review.
  if (!supported || !supported.length) return { effort: null, note: 'tier takes no reasoning_effort' };
  if (tier && tier !== 'primary' && isEscalation(want)) {
    return { effort: REASONING_EFFORT,
             note: 'ESCALATION "' + want + '" is primary-tier only — recovery tiers stay at "'
                   + REASONING_EFFORT + '" (v9.7.219: escalating every tier produced SAFE_FALLBACK)' };
  }
  if (!want)                      return { effort: REASONING_EFFORT, note: 'defaulted (none requested)' };
  if (EFFORT_LADDER.indexOf(want) < 0)
    return { effort: REASONING_EFFORT, note: 'UNKNOWN effort "' + want.slice(0, 16) + '" — not a GPT-5.6 value' };
  if (supported.indexOf(want) >= 0) return { effort: want, note: '' };
  // Supported by the family but not this tier: step toward it along the ladder.
  const wantIx = EFFORT_LADDER.indexOf(want);
  let best = supported[0], bestDist = Math.abs(EFFORT_LADDER.indexOf(best) - wantIx);
  supported.forEach(function (e) {
    const d = Math.abs(EFFORT_LADDER.indexOf(e) - wantIx);
    if (d < bestDist) { best = e; bestDist = d; }
  });
  return { effort: best, note: 'tier cannot take "' + want + '" — nearest supported is "' + best + '"' };
}

// (v7.78) DOWN ONE RUNG (Gil, 9/23): GPT-6 Luna primary, 5.6 Luna fallback, 5.4-nano emergency.
// Each model row moved with its own settings (tokens, temperature, gpt5, cacheBreakpoints), with
// one exception: 5.6 Luna takes the FALLBACK SLOT's 8000ms rather than its own 12000ms. The
// fallback slot cannot exceed ~9200ms or, after a primary timeout, the emergency tier is no longer
// admitted (24000 - 12000 - 9200 = 2800 = MIN_TIMEOUT_MS + TIMEOUT_SLACK_MS). The worst case is
// unchanged: 12000 + 8000 + 3700 = 23700ms, all three tiers attempted.
//   gpt-6-luna    cacheBreakpoints: true — GPT-6 takes prompt_cache_options.ttl '30m' in place of
//                 prompt_cache_retention and bills cache writes at 1.25x, the 5.6 explicit-cache
//                 model. If it rejected the breakpoint, that is a fast 400, which is not fatal:
//                 5.6 Luna answers, and the FAIL line names the status.
//   gpt-5.6-luna  cacheBreakpoints: true — how it has run as primary since v7.44. Setting it false
//                 would send it the pre-5.6 retention field it deprecated.
//   gpt-5.4-nano  tokens 3500, not the old emergency tier's 2000: this is a reasoning model and
//                 reasoning tokens count against max_completion_tokens. Timeout cap 8000, its own
//                 figure: the last tier's cap only matters when the tiers above failed FAST (the
//                 7/31 17:06 shape, all in <250ms); after timeouts the budget clamps it to 3700.
// (v7.81) The fixed sentence the extension's SMS refine system prompt carries (buildSystemPromptSmsRefine,
// v9.7.672 onward). A refine call with no explicit effort takes the tier's draftEffort like a full draft.
const SMS_REFINE_MARKER = 'An email to this customer has ALREADY been written and is going out.';
// (v7.79) draftEffort: the effort a tier uses for a FULL DRAFT whose caller asked for none (see the
// tier loop for exactly which requests that is). Set on gpt-6-luna only: it is the one model the
// none-vs-low test measured. Absent on a row = REASONING_EFFORT, exactly as before.
const MODEL_CASCADE = [
  { model: 'gpt-6-luna',              tokens: 3500, timeout: 12000, temperature: null, tier: 'primary',   gpt5: true,  cacheBreakpoints: true,  draftEffort: 'none' },
  { model: 'gpt-5.6-luna',            tokens: 3500, timeout:  8000, temperature: null, tier: 'fallback',  gpt5: true,  cacheBreakpoints: true  },
  // (v7.94) gpt-4.1-mini -> gpt-5.4-mini (see the v7.94 header). A reasoning model, so fixedEffort pins it to 'none' on every
  // call: with no thinking it cannot spend its token budget and return nothing, the failure v7.87 left 5.4-nano over.
  // tokens 3500 and cacheBreakpoints false are the 5.4-nano row's, the 5.4-family call shape this tier ran on through v7.86.
  { model: 'gpt-5.4-mini',            tokens: 3500, timeout:  8000, temperature: null, tier: 'emergency', gpt5: true,  cacheBreakpoints: false, fixedEffort: 'none' },
];

const TOTAL_BUDGET_MS    = 24000;
const MIN_TIMEOUT_MS     = 2500;
const TIMEOUT_SLACK_MS   = 300;
// (v7.64) Primary-tier timeout for an ESCALATED request only (a regen). See the comment at the
// tier loop for why this exists and what it trades away.
const ESCALATED_PRIMARY_TIMEOUT_MS = 18000;
const DEFAULT_MAX_TOKENS = 2500;
const MAX_TOKEN_CAP      = 8192;
const MIN_CONTENT_CHARS  = 150;
const TRANSLATE_MARKER = 'You are a professional automotive BDC translator';   // (v7.91) the translate call's system prompt
const REFINE_MIN_SMS_CHARS = 20;   // (v7.88) the SMS rewrite's floor: its reply is {"sms":"..."} alone
// ── (v7.58) RESPONSE CONTRACTS ────────────────────────────────────────────────────────────
// Every content guard below MIN_CONTENT_CHARS was written for ONE response shape: a three-field
// customer draft. That was the only shape this Worker served until the extension's comprehension
// observer started asking it a one-fact question, whose correct answer is 40 characters long.
// The guards did exactly what they say and rejected it at every tier, forever.
//
// The contract is declared by the REQUEST, not inferred from the response. Inferring it would
// mean "a response with no sms/email/voicemail key isn't a draft, so judge it loosely" — which
// is precisely the enumeration trap this codebase keeps getting caught by, and it would wave a
// genuinely broken draft straight through. Declaring it means the strict path is the default and
// an unknown, malformed or absent value falls back to 'draft'. A caller cannot loosen the draft
// guards by accident, only by asking for a different contract by name.
const RESPONSE_CONTRACT_DRAFT   = 'draft';
const RESPONSE_CONTRACT_FACT    = 'fact';
const RESPONSE_CONTRACTS        = [RESPONSE_CONTRACT_DRAFT, RESPONSE_CONTRACT_FACT];
function normalizeContract(v) {
  return RESPONSE_CONTRACTS.indexOf(v) >= 0 ? v : RESPONSE_CONTRACT_DRAFT;
}
// The 'fact' floor. Not a length — a length is the wrong instrument for a short answer, which is
// how we got here. A usable fact answer is a JSON OBJECT WITH AT LEAST ONE KEY. That still
// rejects everything the length floor was actually catching on this path: "", "{}", "[]", a bare
// "{" (unparseable), and a reasoning burn that returns nothing.
function factContractFailure(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { return 'not JSON'; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return 'not a JSON object';
  if (Object.keys(parsed).length === 0) return 'empty JSON object';
  return null;
}
// (v7.45) Per-field floors — deliberately far below any real minimal draft (the shortest
// legitimate sms in production logs runs well over these). These exist to catch a field that
// never really started, not to enforce a quality bar.
const MIN_FIELD_CHARS_EMAIL = 25;
const MIN_FIELD_CHARS_SMS   = 15;
// (v7.47) Hard cap on how much of a rejected field value reaches the failure log. Enough to
// identify the failure shape, far too little to leak a draft. Do not raise this.
const DEGENERATE_SAMPLE_CHARS = 40;

// (v7.94) gpt-4.1-mini -> gpt-5.4-mini, the emergency tier's model again (v7.89's pairing). gpt-4.1-mini shuts down 1/14/2027.
// gpt-5.4-mini reasons, so the call changes shape: reasoning_effort 'none', no temperature (the cascade never sends one to a
// GPT-5 model either), and 16 completion tokens rather than 4, so a one-word answer never lands at the cap.
const CLASSIFIER_MODEL      = 'gpt-5.4-mini';   // (v7.89) gpt-4.1-nano answers 404 since 10/23; (v7.94) gpt-4.1-mini retires 1/14/2027
const CLASSIFIER_TIMEOUT_MS = 3000;
const CLASSIFIER_MAX_TOKENS = 16;
const CLASSIFIER_EFFORT     = 'none';
const REGEN_CONSTRAINT_TEXT =
  "\n\n━━━ CRITICAL OVERRIDE — EDIT, DON'T REWRITE ━━━\n" +
  "Your previous draft (the assistant message below) asked the customer for a phone " +
  "number, but their phone IS ALREADY ON FILE. Return the SAME JSON with ONLY the " +
  "phone-number request removed — never ask for, mention, or reference a phone number " +
  "in any form. Do not write 'send me your number', 'what's the best number', " +
  "'I don't have a phone number on file', 'send the best one', or any variation. " +
  "Preserve every other field and every other sentence exactly as written: same " +
  "substance, same tone, and ESPECIALLY any status facts the draft already stated — a " +
  "vehicle that is SOLD or no longer available, a placed deposit, another agent working " +
  "the deal, a pending approval. Do NOT soften, drop, or talk around those facts. Do NOT " +
  "add appointment offers, pivots, or new angles the draft did not already have. Output " +
  "the complete JSON object with all original fields. Change only the phone-number ask.\n" +
  "━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";

const CACHE_KEY_PREFIX = 'lp';
// (v7.61) The retention hint, in the field the 5.6 families take. '24h' was the value carried by
// the deprecated prompt_cache_retention; the guidance notes 5.6 governs retention through
// prompt_cache_options.ttl instead, where '30m' is currently the only supported value. Sending an
// unsupported ttl risks a 400 on the primary tier, so this is set to the documented value rather
// than the old one — and named CACHE_TTL so nothing silently keeps meaning "retention".
const CACHE_TTL        = '30m';
// (v7.64) The pre-5.6 field, restored for the two older tiers and the classifier. This is not a
// deprecated leftover — it is the field those models accept, and sending them the 5.6 field
// instead is what took the recovery ladder down between v7.61 and v7.64.
const CACHE_RETENTION_LEGACY = '24h';

// (v7.48) TTL CUT FROM 604800s (7 DAYS) TO 120s. The old value could never be reached:
// edgeCacheKey() hashes centralTodayStr() + systemText + userText, and the USER prompt
// carries "CURRENT TIME: <h>:<mm> <AM/PM> Central", built popup-side from an unrounded
// getMinutes(). The key therefore turns over every clock minute, so an entry written with a
// 7-day TTL is unreadable roughly 60 seconds after it is stored. Measured on the 8/8 log:
// 3 generations, 3 MISS, 3 STORED, 0 HIT — the cache was pure write amplification.
// 120s keeps the ONE case the key can actually serve — a double-clicked Generate or a client
// retry landing inside the same minute, which would otherwise pay for a second model call —
// and stops hoarding entries nothing will ever read. If [EDGE-CACHE] HIT stays at zero over a
// real week, delete the lookup and the store outright; the log line is what tells you.
const EDGE_CACHE_TTL = 120;

const DEALER_INFO = {
  '6189':  { name: 'Community Toyota',          address: '4701 East Fwy, Baytown, TX 77521',
             mapsUrl: 'https://maps.app.goo.gl/sEhPfmP56MobvuKh9' },
  '6191':  { name: 'Community Honda',           address: '5700 East Fwy, Baytown, TX 77521',
             mapsUrl: 'https://maps.app.goo.gl/XqzEaJaNu1KETued7' },
  '6190':  { name: 'Community Kia',             address: '4141 East Fwy, Baytown, TX 77521',
             mapsUrl: 'https://maps.app.goo.gl/Tjvo2UmxZPRskfZM6' },
  '24399': { name: 'Community Honda Lafayette', address: '2503 SE Evangeline Thruway, Lafayette, LA 70508',
             mapsUrl: 'https://maps.app.goo.gl/hHhoyq1x8aoUwJCu5' },
  '21135': { name: 'Audi Lafayette',            address: '6160 Johnston St, Lafayette, LA 70503',
             mapsUrl: 'https://maps.app.goo.gl/HWxzrdmpDcaWuJ778' },
};

const TEXT_ENCODER = new TextEncoder();
const PHONE_ON_FILE_RE = /Customer\s+Phone\s*:\s*([^\n]{0,80})/i;

const CLASSIFIER_PROMPT_PREFIX =
  "You are a binary classifier. Read the following message and answer YES or NO.\n\n" +
  "Question: Does this message ask the recipient to provide, send, share, " +
  "confirm, or supply their phone number? Include direct requests " +
  '("send me your number"), indirect requests ("I don\'t have a number for ' +
  'you yet"), and trailing tags ("just send the best one to use").\n\n' +
  'Message:\n"""\n';
const CLASSIFIER_PROMPT_SUFFIX = '\n"""\n\nAnswer with only YES or NO.';

// (v7.48) PHONE-ASK PREFILTER — SHADOW MODE, NOT YET GATING ANYTHING.
// The classifier costs ~545ms (measured twice on the 8/8 log: 5086-4539=547, 5309-4765=544)
// and runs AFTER the primary returns, so it is serial in the agent's wait. The obvious saving
// is to skip the model call when the draft plainly contains no phone request — but the size of
// that saving is UNMEASURED: the worker never logged how often the classifier runs at all
// (fixed above), and of the two runs on record both returned NO, which is not a rate.
// So this ships as measurement only. It computes a verdict, logs agreement with the model, and
// changes NOTHING. Flip it to an actual skip once real traffic shows the run rate and zero
// "prefilter=NO but model=YES" misses — never before.
//
// A FALSE SKIP REINTRODUCES A KNOWN DEFECT, which is why this is deliberately over-broad: the
// classifier exists to stop LP asking for a phone number already on the lead, a rule the system
// prompt states outright ("NEVER ask for contact information that is already on the lead").
// Recall matters, precision does not — a prefilter YES just means we pay what we pay today.
//
// MEASURED CAVEAT THAT LOWERS THE EXPECTED PAYOFF, recorded so it is not rediscovered: "number"
// is badly overloaded in this domain. The 30-case corpus is 15/15 on recall but only 14/15
// silent, and the one noisy case is ordinary price talk — "let me see what the manager can do on
// the numbers" — which is a routine BDC sentence, not a phone ask. Every draft that discusses
// payment, trade or OTD figures will trip \bnumbers\b and still pay for the model call, so the
// real wouldSkip rate is likely well below what the phrase list suggests. Tightening it (require
// your/a/best/good/this before "number") would trade recall for precision, and recall is the side
// that carries the compliance risk — so it stays broad and the shadow data decides.
//
// The hard case, and the reason a regex can never be the whole answer: CLASSIFIER_PROMPT_PREFIX
// names "just send the best one to use" as a positive, and that phrasing contains no phone word
// whatsoever. It is covered here by the bare "best one/way to use|reach|send" alternative, but
// that is a patch on one known phrasing, not a general solution. Any future skip must be judged
// on measured misses, not on this list looking complete.
const PHONE_ASK_PREFILTER_RE = new RegExp([
  '\\b(?:phone|number|numbers|cell|mobile|digits|extension)\\b',
  '\\breach (?:you|me)\\b', '\\bcall (?:you|me)\\b', '\\btext (?:you|me)\\b',
  '\\bcontact (?:info|information|details)\\b',
  '\\bbest (?:one|way|time)\\s+to\\s+(?:use|reach|call|text|send)\\b',
  '\\bsend\\s+(?:me|over|us)\\b', '\\bshare\\s+(?:it|that|the best)\\b',
  '\\bwhat(?:\'|\u2019)?s\\s+the\\s+best\\b', '\\bgood\\s+(?:one|way)\\s+to\\s+(?:use|reach)\\b'
].join('|'), 'i');

const FINISH_MAP = {
  stop:           'STOP',
  length:         'MAX_TOKENS',
  content_filter: 'SAFETY',
  tool_calls:     'OTHER',
  function_call:  'OTHER',
};

const CORS_HEADERS = {
  'Content-Type':                 'application/json',
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-LP-Key',
  'Access-Control-Max-Age':       '86400',
  'X-Content-Type-Options':       'nosniff',
  'Vary':                         'Origin',
};

// (v7.77) NEUTRAL, BECAUSE AN OLDER EXTENSION MAY STILL SHOW IT. Extensions since v9.7.379 refuse to
// render a _fallback envelope and v9.7.706 shows the agent a failure notice instead; this text is the
// backstop for anything older. The v7.76 wording pushed an appointment ("would today or tomorrow work
// better to come in?") on every lead -- opted-out, exiting, sold or remote alike -- and carried
// unfilled [Agent] / [Store] placeholders one paste from a customer. It now asks for nothing, names
// no one and has no brackets. Same three fields, so an older client still parses it.
const SAFE_FALLBACK_TEXT = JSON.stringify({
  sms:       "Thanks for reaching out. I'm pulling your information together and will follow up shortly.",
  email:     "Subject: Following up on your inquiry\n\nHi,\n\nThanks for reaching out. I'm pulling your information together and will follow up shortly.\n\nThank you",
  voicemail: "Hi, thanks for reaching out. I'm pulling your information together and will follow up shortly.",
});

function _newBucket() {
  // (v7.49) 'abandoned' added alongside the top-level ratings map; without it a bucket's
  // total counts rows its rating fields do not, and per-store rates drift from the top line.
  return { up: 0, weak_up: 0, neutral: 0, down: 0, abandoned: 0, incomplete: 0,
           explicitUp: 0, explicitDown: 0, implicitDown: 0, total: 0 };
}
// (v7.51) `signal` is the only field that separates an explicit thumb from an implicit
// regen/chip-then-abandoned session, so a bucket keyed on `rating` alone merges them and every
// per-bucket 👎 column overstates real rejection. Live 8/11: Honda Baytown showed 7 and Kia
// Baytown 6 while the true explicit count for the whole day was 2, both at Toyota Baytown.
function _tallyBucket(bucket, rating, signal) {
  bucket.total++;
  if (rating && bucket[rating] !== undefined) bucket[rating]++;
  if (signal === 'explicit') {
    if (rating === 'down') bucket.explicitDown++;
    else if (rating === 'up' || rating === 'weak_up') bucket.explicitUp++;
  } else if (rating === 'down') bucket.implicitDown++;
}
function _bucketRates(b) {
  const shipped  = (b.up || 0) + (b.weak_up || 0) + (b.neutral || 0);
  const firstTry = (b.up || 0) + (b.weak_up || 0);
  const down     = (b.down || 0);
  const total    = b.total || 0;
  return {
    up: b.up || 0, weak_up: b.weak_up || 0, neutral: b.neutral || 0, down,
    abandoned: b.abandoned || 0,
    incomplete: b.incomplete || 0,
    explicitUp: b.explicitUp || 0, explicitDown: b.explicitDown || 0, implicitDown: b.implicitDown || 0,
    total,
    engaged: total - (b.abandoned || 0) - (b.incomplete || 0),
    engagedShippedRate:  (total - (b.abandoned || 0) - (b.incomplete || 0)) ? Math.round(100 * shipped  / (total - (b.abandoned || 0) - (b.incomplete || 0))) : 0,
    engagedFirstTryRate: (total - (b.abandoned || 0) - (b.incomplete || 0)) ? Math.round(100 * firstTry / (total - (b.abandoned || 0) - (b.incomplete || 0))) : 0,
    shipped,
    firstTry,
    posRate:      total ? Math.round(100 * shipped  / total) : 0,
    shippedRate:  total ? Math.round(100 * shipped  / total) : 0,
    firstTryRate: total ? Math.round(100 * firstTry / total) : 0,
    downRate:     total ? Math.round(100 * down     / total) : 0,
  };
}
// (v7.77) THE LICENSE KEYS, BY PREFIX, PAGED. Every writer in this file mints licenses as 'LP-' +
// 8 characters (/provision-license), so the list is the 'LP-' prefix, read to the end with the
// cursor. KV lists keys in UTF-8 byte order, and every telemetry prefix (commit: degen: feedback:
// invite: perf:) is lowercase, so ALL uppercase keys sort before ALL telemetry: a second, cheap
// list-only pass reads from the start of the namespace and stops at the first lowercase key, which
// finds any license written in an OLDER uppercase format without ever touching telemetry. One more
// prefix read finds stray lowercase 'lp-' duplicates (the pre-v7.37 validate-license backfill wrote
// the record under the key exactly as typed). Both are returned flagged, never dropped silently.
async function _listLicenseKeys(env) {
  const out = { keys: [], other: [], lowercase: [], counts: { lp: 0, other: 0, lowercase: 0 }, pages: 0 };
  const listAll = async (opts, onKey) => {
    let cursor, stop = false;
    do {
      const page = await env.LEADPRO_LICENSES.list({ ...opts, limit: 1000, ...(cursor ? { cursor } : {}) });
      out.pages++;
      for (const k of page.keys) { if (onKey(k) === false) { stop = true; break; } }
      cursor = (stop || page.list_complete) ? null : page.cursor;
    } while (cursor);
  };
  await listAll({ prefix: 'LP-' }, k => { out.keys.push({ name: k.name, format: 'LP-' }); out.counts.lp++; });
  await listAll({}, k => {
    if (k.name.charCodeAt(0) >= 0x61) return false;            // 'a' and above: telemetry. Stop.
    if (k.name.startsWith('LP-')) return true;
    out.keys.push({ name: k.name, format: 'other' }); out.other.push(k.name); out.counts.other++;
    return true;
  });
  await listAll({ prefix: 'lp-' }, k => {
    out.keys.push({ name: k.name, format: 'lowercase' }); out.lowercase.push(k.name); out.counts.lowercase++;
  });
  return out;
}

// (v7.77) CENTRAL-DAY FEEDBACK READS. /feedback/drafts and /degenerate have answered date= as a
// Central calendar day since v7.29/v7.72; summary and range answered it as a UTC day, so a row
// written at 9:30 PM Central counted toward the NEXT day there and toward the right day everywhere
// else, including the reporter's daily email (Central since reporter v1.5/v1.7). Keys carry a UTC
// server timestamp, so a Central day spans two UTC-date prefixes; each row is placed by its own
// ts (the same field /feedback/drafts filters on), falling back to the key's server timestamp for a
// row that carries none -- the reporter keeps such rows too, so they are not dropped here.
function _centralDateOfMs(ms) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(ms));
}
function _shiftDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
async function _readFeedbackByCentralDay(env, dates) {
  const want = new Set(dates);
  const prefixes = new Set();
  for (const d of dates) for (const p of centralDayUtcWindow(d).utcPrefixes) prefixes.add(p);
  const byDate = {};
  for (const d of dates) byDate[d] = [];
  await Promise.all([...prefixes].map(async (pfx) => {
    let cursor;
    do {
      const page = await env.LEADPRO_LICENSES.list({ prefix: 'feedback:' + pfx, limit: 1000, ...(cursor ? { cursor } : {}) });
      const vals = await Promise.all(page.keys.map(key => env.LEADPRO_LICENSES.get(key.name)));
      vals.forEach((val, i) => {
        if (!val) return;
        let e; try { e = JSON.parse(val); } catch { return; }
        let t = Date.parse(e && e.ts);
        if (!(t > 0)) t = Date.parse(page.keys[i].name.slice('feedback:'.length, 'feedback:'.length + 24));
        if (!(t > 0)) return;
        const cd = _centralDateOfMs(t);
        if (want.has(cd)) byDate[cd].push(e);
      });
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
  }));
  return byDate;
}
// (v7.84) perf: rows by Central day -- the same read as _readFeedbackByCentralDay, over the perf: prefix.
const AGENTS_MAX_DAYS = 14;   // perf: rows are written with a 14-day TTL
const AGENTS_CACHE_PREFIX = 'agentsday:v785:';   // (v7.85) one finished Central day's /agents result
const RANGE_DAY_CACHE_PREFIX = 'rangeday:v786:';   // (v7.86) one finished Central day's /feedback/range result
async function _readPerfByCentralDay(env, dates) {
  const want = new Set(dates);
  const prefixes = new Set();
  for (const d of dates) for (const p of centralDayUtcWindow(d).utcPrefixes) prefixes.add(p);
  const byDate = {};
  for (const d of dates) byDate[d] = [];
  await Promise.all([...prefixes].map(async (pfx) => {
    let cursor;
    do {
      const page = await env.LEADPRO_LICENSES.list({ prefix: 'perf:' + pfx, limit: 1000, ...(cursor ? { cursor } : {}) });
      const rowsP = await _kvPageRows(env.LEADPRO_LICENSES, page);   // (v7.93) L-10: metadata first, a get only when absent
      rowsP.forEach((r) => {
        if (!r) return;
        const t = Date.parse(r && r.ts);
        if (!(t > 0)) return;
        const cd = _centralDateOfMs(t);
        if (want.has(cd)) byDate[cd].push(r);
      });
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
  }));
  return byDate;
}
function _centralHourKey(ms) {
  const p = {};
  for (const part of new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms))) p[part.type] = part.value;
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour;
}
const _PERF_FAIL_TIERS = new Set(['fallback', 'emergency', 'exhausted']);
// (v7.84) The join. perf: rows say who (the license holder) and how the call went; feedback rows say what happened to
// the draft. A feedback row is credited by its workerRequestId's perf row, else by its own `user`, else 'Unattributed'.
// meta.agent is never used for credit: it is the lead's BD Agent, not the person at the keyboard.
function _agentBreakdown(perfRows, fbRows) {
  const agents = {};
  const A = (name) => agents[name] || (agents[name] = {
    drafts: 0, failures: 0, rewrites: 0, builds: {}, latestBuild: null, latestAt: null, firstAt: null, _hours: new Set(), _lat: [],
    _b: _newBucket(), _leads: new Set(), regens: 0, chips: 0, chipFreq: {}, stores: {}, mix: { firstTouch: 0, followUp: 0, showroom: 0 },
  });
  const byReq = new Map();
  for (const r of perfRows || []) {
    if (!r) continue;
    const who = r.agent ? String(r.agent) : null;
    if (r.requestId && who) byReq.set(r.requestId, who);
    if (!who || r.contract !== 'draft') continue;
    const a = A(who), t = Date.parse(r.ts);
    if (_PERF_FAIL_TIERS.has(r.tier)) { a.failures++; continue; }
    a.drafts++;
    if (r.smsRefine) a.rewrites++;
    const v = r.extensionVersion || '(not recorded)';
    a.builds[v] = (a.builds[v] || 0) + 1;
    if (t > 0) {
      if (!a.latestAt || r.ts > a.latestAt) { a.latestAt = r.ts; a.latestBuild = v; }
      if (!a.firstAt || r.ts < a.firstAt) a.firstAt = r.ts;
      a._hours.add(_centralHourKey(t));
    }
    if (typeof r.latency === 'number' && r.tier === 'primary') a._lat.push(r.latency);
  }
  let joined = 0, byUser = 0, unattributed = 0;
  for (const raw of fbRows || []) {
    const e = _normaliseAbandoned(raw);
    if (!e) continue;
    let who = (e.workerRequestId && byReq.get(e.workerRequestId)) || null;
    if (who) joined++;
    else if (e.user) { who = String(e.user); byUser++; }
    else { who = 'Unattributed'; unattributed++; }
    const a = A(who), m = e.meta || {};
    _tallyBucket(a._b, e.rating, e.signal);
    if (m.autoLeadId) a._leads.add(String(m.autoLeadId));
    a.regens += +e.regenCount || 0;
    a.chips  += Math.max(+e.chipCount || 0, (e.chipsUsed || []).length);   // a row may carry the list without the count
    for (const c of (e.chipsUsed || [])) a.chipFreq[c] = (a.chipFreq[c] || 0) + 1;
    const st = m.store || 'unknown';
    a.stores[st] = (a.stores[st] || 0) + 1;
    if (e.rating !== 'incomplete') {
      if (/showroom/i.test(String(m.scenario || ''))) a.mix.showroom++;
      else if (m.convState === 'first-touch') a.mix.firstTouch++;
      else a.mix.followUp++;
    }
  }
  const out = {};
  for (const [name, a] of Object.entries(agents)) {
    const lat = a._lat.sort((x, y) => x - y);
    const fbTotal = a._b.total;
    out[name] = Object.assign({
      drafts: a.drafts, failures: a.failures, rewrites: a.rewrites, builds: a.builds, latestBuild: a.latestBuild,
      firstAt: a.firstAt, latestAt: a.latestAt, activeHours: a._hours.size,
      perActiveHour: a._hours.size ? +(a.drafts / a._hours.size).toFixed(1) : 0,
      medianDraftMs: lat.length ? lat[Math.floor(lat.length / 2)] : null,
      leads: a._leads.size, leadIds: [...a._leads],
      regens: a.regens, chips: a.chips, draftMsCount: lat.length,   // (v7.85) raw sums, so a client can add days
      avgRegens: fbTotal ? +(a.regens / fbTotal).toFixed(2) : 0,
      avgChips:  fbTotal ? +(a.chips  / fbTotal).toFixed(2) : 0,
      chipFreq: a.chipFreq, stores: a.stores, mix: a.mix,
    }, _bucketRates(a._b));
  }
  return { agents: out, attribution: { feedback: (fbRows || []).length, joined, byUser, unattributed }, perfRows: (perfRows || []).length };
}

function _normaliseAbandoned(e) {
  // (v7.52) the same retroactive rewrite aggregate() applies: an EMPTY meta is positive evidence no
  // draft was ever produced, so a v9.7.540 'abandoned' row is really 'incomplete'.
  return (e && e.rating === 'abandoned' && !(e.meta && Object.keys(e.meta).length))
    ? Object.assign({}, e, { rating: 'incomplete' }) : e;
}

function _decorateBuckets(map) {
  const out = {};
  for (const k of Object.keys(map)) out[k] = _bucketRates(map[k]);
  return out;
}

// (v7.90) DEALER EPROCESS CLICK PATH. See the v7.90 header. The page is a list of <div class="c-cpblock"> sessions; each has a
// header date and time range, the raw path, and a timeline of <div class="c-cpblock__item-right l-<type>"> entries whose link is
// the page and whose delta is the time spent on it. <type> is srp (search results), vdp (vehicle details), lead / current_lead,
// or empty. Parsed with patterns, not a DOM: Workers have none, and only these few fields are read.
const CLICKPATH_PATH_RX = /^\/resrc\/leadinfo\/clickpath\/(\d{5,12})\/?$/;
const CLICKPATH_MAKES_RX = /^(?:Honda|Toyota|Kia|Audi|Acura|Lexus|Hyundai|Nissan|Ford|Chevrolet|Chevy|GMC|Jeep|Ram|Dodge|Subaru|Mazda|Volkswagen|BMW|Mercedes-Benz|Buick|Cadillac|Chrysler|Lincoln|Mitsubishi|Volvo|Genesis|Infiniti|Tesla)$/i;
// (v7.95) GUBAGOO LEAD PAGE. See the v7.95 header. Section headings are short <div>s ("Deal notes", "Vehicle of interest",
// "Referral", "Clickpath"); the Deal notes block is one <td> whose lines are split by <br />. Patterns, not a DOM, as above.
const GUBAGOO_HOST = 'dealer.gubagoo.com';
const GUBAGOO_PATH_RX = /^\/l\/[A-Za-z0-9+\/=_-]{16,300}$/;
function parseGubagooLead(html) {
  const h = String(html || '');
  const tm = /<title>\s*([^<]{0,80}?)\s*Lead\s*#\d{1,9}\s*<\/title>/i.exec(h);
  if (!tm || !/gubagoo/i.test(h)) return null;
  const clean = (x) => String(x || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ');
  const sections = [];
  const hr = /<div[^>]*color:\s*#7f838b[^>]*>\s*([A-Za-z][A-Za-z &]{2,40}?)\s*<\/div>/gi;
  let m;
  while ((m = hr.exec(h))) if (sections.indexOf(m[1].trim()) < 0) sections.push(m[1].trim());
  const out = { leadType: tm[1].replace(/[^A-Za-z &-]/g, '').replace(/\s+/g, ' ').replace(/\s*-\s*Sales\s*$/i, '').trim().slice(0, 60),
    dealNotes: false, creditApp: null, payment: false, trade: false, completed: false, droppedOff: false, sections: sections.slice(0, 12) };
  const di = h.search(/>\s*Deal notes\s*</i);
  if (di < 0) return out;
  const de = h.indexOf('</td>', di);
  const t = clean(h.slice(di, de > di ? de : di + 20000));
  out.dealNotes = true;
  const ca = /Credit App(?:lication)?\s*:\s*([A-Za-z ]{2,24})/i.exec(t);
  if (ca) {
    const v = ca[1].trim().toLowerCase();
    out.creditApp = /^not\s+started|^no\b/.test(v) ? 'not_started' : /^(?:submitted|complete|completed|yes)\b/.test(v) ? 'submitted'
      : /^(?:started|in progress)\b/.test(v) ? 'started' : 'unrecognized';
  }
  out.payment = /Payment\s*:\s*\$\s*[\d,]+/i.test(t) && !/No Payment selected/i.test(t);
  out.trade = /Trade-In Vehicle\s*:\s*[A-Za-z0-9]/i.test(t);
  out.completed = /Customer completed VR deal/i.test(t);
  out.droppedOff = /Dropped off on\s+\S/i.test(t);
  return out;
}
function _cpClean(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function _cpVehicle(p) {
  if (p.type === 'vdp') {
    // "new 2027 honda hr v - New 2027 HR-V Honda - Stock# VM720600" -> "New 2027 Honda HR-V", stock VM720600
    const parts = p.title.split(/\s+-\s+/);
    let name = (parts.length > 1 ? parts[1] : parts[0]).replace(/\s*Stock#.*$/i, '').trim();
    const w = name.split(' ');
    if (w.length >= 3 && CLICKPATH_MAKES_RX.test(w[w.length - 1]) && /^(?:19|20)\d{2}$/.test(w[1])) name = [w[0], w[1], w[w.length - 1]].concat(w.slice(2, -1)).join(' ');
    return { kind: 'unit', name: name, stock: (p.title.match(/Stock#\s*([A-Z0-9-]+)/i) || [])[1] || '', dwell: p.dwell };
  }
  return { kind: 'model', name: p.title.replace(/\s+for\s+sale\b[\s\S]*$/i, '').trim(), dwell: p.dwell };
}
function parseClickPath(html, leadNo) {
  return String(html || '').split('<div class="c-cpblock">').slice(1).map(function (b) {
    const leads = [];
    for (const m of b.matchAll(/Lead Submitted - (\d+)/g)) if (leads.indexOf(m[1]) < 0) leads.push(m[1]);
    const pages = [];
    for (const m of b.matchAll(/c-cpblock__item-right l-([a-z_]*)">\s*<a class="c-cpblock__path-link" href="([^"]*)"[^>]*>([\s\S]*?)<\/a>\s*<span class="c-cpblock__path-delta">([^<]*)</g)) {
      let path = ''; try { const u = new URL(m[2]); path = (u.pathname + u.search).slice(0, 200); } catch (e) {}
      pages.push({ type: m[1] || 'page', title: _cpClean(m[3]).slice(0, 160), path: path, dwell: _cpClean(m[4]) });
    }
    return {
      date: _cpClean((b.match(/c-cpblock__header-ts">([^<]*)</) || [])[1]),
      range: _cpClean((b.match(/c-cpblock__header-range">([^<]*)</) || [])[1]),
      leads: leads,
      current: /current_lead/.test(b) || (!!leadNo && leads.indexOf(String(leadNo)) >= 0),
      pages: pages,
      vehicles: pages.filter(function (p) { return p.type === 'vdp' || p.type === 'srp'; }).map(_cpVehicle)
    };
  });
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return corsResponse(null, 204);

    const url = new URL(request.url);

    // (v7.96) Car Check usage: POST a session summary (no key), GET the report (director key).
    if (request.method === 'POST' && url.pathname.endsWith('/ccusage')) return handleCcUsagePost(request, env);
    if (request.method === 'GET' && url.pathname.endsWith('/ccusage/report')) {
      const _b = (request.headers.get('Authorization') || '').match(/^\s*Bearer\s+(\S+)\s*$/i);
      const k = url.searchParams.get('key') || request.headers.get('X-LP-Key') || (_b ? _b[1] : '') || '';
      const a = await validateLicenseRecord(k, env);
      if (!a.valid || a.record.persona !== 'director') return corsResponse('{"error":"Unauthorized — director key required (?key= or X-LP-Key)"}', 403);
      return handleCcUsageReport(url, env);
    }

    // (v7.72) /degenerate joins the director-gated reads. It carries draft-field samples and
    // prompt sizes, so it sits behind the same door as /feedback/drafts rather than beside the
    // unauthenticated /valuefact.
    // (v7.77) /perf joins them: request ids, sizes and timings, no content, but it is the fleet's
    // traffic shape and belongs behind the same door.
    if (request.method === 'GET' && /\/(?:feedback\/(?:summary|range|drafts)|degenerate|perf|agents)$/.test(url.pathname)) {
      // (v7.82) Also "Authorization: Bearer <key>". Claude's environment credentials can only send the key that way
      // (Gil, 10/5: the form offers Bearer and nothing else), so ?key= and X-LP-Key alone kept every session at 403.
      // Read endpoints only; the director check below is unchanged.
      const _bearer = (request.headers.get('Authorization') || '').match(/^\s*Bearer\s+(\S+)\s*$/i);
      const readKey = url.searchParams.get('key') || request.headers.get('X-LP-Key') || (_bearer ? _bearer[1] : '') || '';
      const readAuth = await validateLicenseRecord(readKey, env);
      if (!readAuth.valid || readAuth.record.persona !== 'director') {
        return corsResponse('{"error":"Unauthorized — director key required (?key= or X-LP-Key)"}', 403);
      }
    }

    if (request.method === 'POST' && url.pathname.endsWith('/appointment-invite')) {
      return handleAppointmentInvite(request, env);
    }

    if (request.method === 'POST' && url.pathname.endsWith('/provision-license')) {
      let body;
      try { body = await request.json(); }
      catch { return corsResponse('{"error":"Invalid JSON"}', 400); }

      const { directorKey, agentName, agentEmail, persona, stores, dealer } = body || {};
      if (!directorKey || !agentName) {
        return corsResponse('{"error":"directorKey and agentName required"}', 400);
      }
      const auth = await validateLicenseRecord(directorKey, env);
      if (!auth.valid) {
        return corsResponse(JSON.stringify({ error: 'Unauthorized: ' + auth.error }), 403);
      }
      if (auth.record.persona !== 'director') {
        return corsResponse('{"error":"Only Director keys can provision licenses"}', 403);
      }
      if (!env.LEADPRO_LICENSES) {
        return corsResponse('{"error":"LEADPRO_LICENSES KV not bound"}', 503);
      }

      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let newKey = 'LP-';
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      for (const b of bytes) newKey += chars[b % chars.length];

      const record = {
        dealer:     dealer || auth.record.dealer || 'Community Auto Group',
        agentName:  agentName,
        agentEmail: agentEmail || '',
        persona:    persona || 'bdc',
        stores:     stores || [],
        active:     true,
        createdAt:  Date.now(),
        expiresAt:  null,
        createdBy:  directorKey,
      };
      await env.LEADPRO_LICENSES.put(newKey, JSON.stringify(record));
      return corsResponse(JSON.stringify({ ok: true, licenseKey: newKey, record }), 200);
    }

    if (request.method === 'POST' && url.pathname.endsWith('/validate-license')) {
      let body;
      try { body = await request.json(); }
      catch { return corsResponse('{"error":"Invalid JSON"}', 400); }

      const { licenseKey, agentEmail } = body || {};
      if (!licenseKey) {
        return corsResponse('{"error":"licenseKey required"}', 400);
      }
      const result = await validateLicenseRecord(licenseKey, env);
      if (!result.valid) {
        return corsResponse(JSON.stringify({ ok: false, error: result.error }), 200);
      }
      // (v7.37 fix) Write back under the SAME normalized key validateLicenseRecord actually
      // matched on, not the raw request body value. Before this fix, a lowercase-typed (but
      // valid, case-insensitively-matched) key would write this backfill under a brand-new
      // lowercase KV entry instead of updating the real uppercase record -- creating a stray
      // duplicate and never actually persisting the agentEmail/firstUsedAt onto the license
      // that will be looked up (uppercase) every time after.
      const normalizedKey = String(licenseKey).trim().toUpperCase();
      if (agentEmail && env.LEADPRO_LICENSES && !result.record.agentEmail) {
        result.record.agentEmail = agentEmail;
        result.record.firstUsedAt = Date.now();
        await env.LEADPRO_LICENSES.put(normalizedKey, JSON.stringify(result.record));
      }
      return corsResponse(JSON.stringify({
        ok:        true,
        persona:   result.record.persona,
        agentName: result.record.agentName,
        dealer:    result.record.dealer,
        stores:    result.record.stores || [],
      }), 200);
    }

    if (request.method === 'GET' && url.pathname.endsWith('/feedback/range')) {
      const fromParam = url.searchParams.get('from');
      const toParam   = url.searchParams.get('to');
      if (!fromParam || !toParam) return corsResponse('{"error":"from and to required"}', 400);

      // (v7.77) CENTRAL DAYS. The day list is built by date-string arithmetic (not setDate on a
      // Date object, which is UTC-in-the-Worker only by accident of the runtime's zone), and every
      // row is placed on its own Central day. Each UTC-date prefix is read ONCE for the whole
      // range, so a Central day spanning two prefixes does not double the reads.
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fromParam) || !/^\d{4}-\d{2}-\d{2}$/.test(toParam)) {
        return corsResponse('{"error":"from and to must be YYYY-MM-DD (Central days)"}', 400);
      }
      const dates = [];
      for (let cur = fromParam; cur <= toParam && dates.length < 90; cur = _shiftDateStr(cur, 1)) dates.push(cur);
      // (v7.86) one finished Central day is computed once
      const _rdKey = (fromParam === toParam && fromParam < centralTodayStr()) ? RANGE_DAY_CACHE_PREFIX + fromParam : null;
      if (_rdKey) {
        try { const hit = await env.LEADPRO_LICENSES.get(_rdKey); if (hit) return corsResponse(hit, 200); } catch (eRd) {}
      }

      const allEntries = [];
      const byDay = {};
      const _byDate = await _readFeedbackByCentralDay(env, dates);

      dates.forEach((date) => {
        // (v7.52) same retroactive normalisation as aggregate() — the byDay series below
        // filters raw entries itself, so it needs the rewrite applied before it counts.
        const dayEntries = _byDate[date].map(_normaliseAbandoned);
        for (const e of dayEntries) allEntries.push(e);

        const dayTotal    = dayEntries.length;
        const dayShipped  = dayEntries.filter(e => e.rating === 'up' || e.rating === 'weak_up' || e.rating === 'neutral').length;
        const dayFirstTry = dayEntries.filter(e => e.rating === 'up' || e.rating === 'weak_up').length;
        const dayDown     = dayEntries.filter(e => e.rating === 'down').length;
        // (v7.54) The engaged basis, matching aggregate() and _bucketRates(). `incomplete` was
        // never emitted here, so a consumer could not derive this itself.
        const dayIncomplete = dayEntries.filter(e => e.rating === 'incomplete').length;
        const dayAbandoned  = dayEntries.filter(e => e.rating === 'abandoned').length;
        const dayEngaged    = dayTotal - dayAbandoned - dayIncomplete;
        byDay[date] = {
          total: dayTotal,
          // (v7.54) Same denominator as every tile and bucket. Kept beside posRate rather than
          // replacing it, so nothing already reading posRate changes underfoot.
          incomplete:          dayIncomplete,
          engaged:             dayEngaged,
          engagedShippedRate:  dayEngaged ? Math.round(100 * dayShipped  / dayEngaged) : 0,
          engagedFirstTryRate: dayEngaged ? Math.round(100 * dayFirstTry / dayEngaged) : 0,
          posRate:      dayTotal ? Math.round(100 * dayShipped  / dayTotal) : 0,
          shippedRate:  dayTotal ? Math.round(100 * dayShipped  / dayTotal) : 0,
          firstTryRate: dayTotal ? Math.round(100 * dayFirstTry / dayTotal) : 0,
          shipped: dayShipped,
          firstTry: dayFirstTry,
          up: dayFirstTry,
          down: dayDown,
          neutral: dayEntries.filter(e => e.rating === 'neutral').length,
          regens: dayEntries.filter(e => e.signal === 'implicit_regen_copy' || e.signal === 'implicit_regen_no_copy').length,
          // (v7.49) split + abandoned-excluded basis, mirroring aggregate()
          abandoned:    dayEntries.filter(e => e.rating === 'abandoned').length,
          explicitUp:   dayEntries.filter(e => e.signal === 'explicit' && (e.rating === 'up' || e.rating === 'weak_up')).length,
          explicitDown: dayEntries.filter(e => e.signal === 'explicit' && e.rating === 'down').length,
          implicitUp:   dayEntries.filter(e => e.signal !== 'explicit' && e.rating === 'up').length,
          // (v7.53) same pair as the top level, so a per-day chart can split the same way a tile does.
          implicitDown: dayEntries.filter(e => e.signal !== 'explicit' && e.rating === 'down').length,
        };
      });

      const summary = aggregate(allEntries);
      const _rdBody = JSON.stringify({
        from: fromParam, to: toParam, dates, tz: 'America/Chicago',
        ...summary,
        byDay,
      });
      if (_rdKey) { try { await env.LEADPRO_LICENSES.put(_rdKey, _rdBody, { expirationTtl: 60 * 60 * 24 * 31 }); } catch (eRp) {} }
      return corsResponse(_rdBody, 200);
    }

    if (request.method === 'GET' && url.pathname.endsWith('/feedback/summary')) {
      // (v7.77) date= is a CENTRAL day, and the default is Central today (was UTC today, which
      // after 7 PM Central was already tomorrow). Same basis as /feedback/drafts and the reporter.
      const dateParam = url.searchParams.get('date') || centralTodayStr();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return corsResponse('{"error":"date must be YYYY-MM-DD (Central day)"}', 400);
      let entries;
      try {
        entries = (await _readFeedbackByCentralDay(env, [dateParam]))[dateParam];
      } catch(e) {
        return corsResponse(JSON.stringify({ error: e.message }), 500);
      }

      const summary = aggregate(entries);
      const chipFreq = {};
      const byScenario = {};
      // (v7.77) byScenario gets what every other bucket already had. (a) e.signal, as v7.51 gave
      // byStore/byPersona/byLeadSource/byFlag -- without it every scenario's explicitDown was 0 and
      // every rejection counted as implicit. (b) the v7.52 abandoned->incomplete rewrite, which
      // aggregate() applies internally for the top line; this loop read the raw rows, so a pre-541
      // 'abandoned' row sat in a scenario's abandoned column and the top line's incomplete column,
      // and the buckets could not reconcile with the totals beside them.
      for (const e of entries.map(_normaliseAbandoned)) {
        (e.chipsUsed || []).forEach(c => { chipFreq[c] = (chipFreq[c] || 0) + 1; });
        const sc = e.meta?.scenario || 'unknown';
        if (!byScenario[sc]) byScenario[sc] = _newBucket();
        _tallyBucket(byScenario[sc], e.rating, e.signal);
      }
      return corsResponse(JSON.stringify({
        date: dateParam, tz: 'America/Chicago',
        ...summary,
        chipFreq,
        byScenario: _decorateBuckets(byScenario),
      }), 200);
    }

    if (request.method === 'GET' && url.pathname.endsWith('/feedback/drafts')) {
      const dateParam = url.searchParams.get('date') || centralTodayStr();
      const { startMs, endMs, utcPrefixes } = centralDayUtcWindow(dateParam);
      const rows = [];
      try {
        for (const pfx of utcPrefixes) {
          let cursor;
          do {
            const page = await env.LEADPRO_LICENSES.list({ prefix: 'feedback:' + pfx, limit: 1000, ...(cursor ? { cursor } : {}) });
            // (v7.41-KV) Same fix as /feedback/range: batch this page's gets instead of one-at-a-time.
            const vals = await Promise.all(page.keys.map(key => env.LEADPRO_LICENSES.get(key.name)));
            for (const val of vals) {
              if (!val) continue;
              try {
                const e = JSON.parse(val);
                if (!e.drafts) continue;
                const t = Date.parse(e.ts);
                if (!(t >= startMs && t < endMs)) continue;
                rows.push({
                  id:         e.id,
                  ts:         e.ts,
                  rating:     e.rating,
                  signal:     e.signal,
                  trigger:    e.trigger,
                  regenCount: e.regenCount || 0,
                  chipsUsed:  e.chipsUsed || [],
                  // (v7.71) THE FIELD THE WRITE SIDE HAS KEPT SINCE v7.58 AND THIS PROJECTION
                  // THREW AWAY. POST /feedback persists workerRequestId; every consumer of the
                  // pairs export reads it from here, so a row reached the export with no way to
                  // tie it to the generation it rates. Spread conditionally, exactly as the write
                  // side does: a pre-v9.7.564 row has no such key and keeps the shape it has
                  // today, so `workerRequestId` present is itself the marker that a row is
                  // correlatable rather than a field that is sometimes empty.
                  ...(e.workerRequestId ? { workerRequestId: e.workerRequestId } : {}),
                  // (v7.76) AND THE BUILD, FOR THE SAME REASON AND ON THE SAME TERMS. Persisting
                  // a field the export throws away is the exact defect v7.71 was written for, so
                  // the read path gains it in the same commit as the write path rather than a
                  // release later. Conditional, so a row written before v9.7.684 comes back
                  // byte-identical to what it does today.
                  ...(e.extensionVersion ? { extensionVersion: e.extensionVersion } : {}),
                  meta:       e.meta || {},
                  drafts:     e.drafts,
                });
              } catch {}
            }
            cursor = page.list_complete ? null : page.cursor;
          } while (cursor);
        }
      } catch (e) {
        return corsResponse(JSON.stringify({ error: e.message }), 500);
      }
      rows.sort((a, b) => (a.ts < b.ts ? 1 : -1));
      return corsResponse(JSON.stringify({ date: dateParam, tz: 'America/Chicago', count: rows.length, rows }), 200);
    }

    // (v7.84) GET /agents?from=YYYY-MM-DD&to=YYYY-MM-DD (or date=) — the per-agent breakdown. See the v7.84 header.
    if (request.method === 'GET' && url.pathname.endsWith('/agents')) {
      const one = url.searchParams.get('date');
      const fromParam = url.searchParams.get('from') || one || centralTodayStr();
      const toParam   = url.searchParams.get('to')   || one || fromParam;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fromParam) || !/^\d{4}-\d{2}-\d{2}$/.test(toParam) || fromParam > toParam) {
        return corsResponse('{"error":"from and to must be YYYY-MM-DD (Central days), from <= to"}', 400);
      }
      const dates = [];
      for (let cur = fromParam; cur <= toParam && dates.length < AGENTS_MAX_DAYS; cur = _shiftDateStr(cur, 1)) dates.push(cur);
      // (v7.85) A finished day is computed once. Only a single day before Central today is cached.
      const _agCacheKey = (dates.length === 1 && dates[0] < centralTodayStr()) ? AGENTS_CACHE_PREFIX + dates[0] : null;
      if (_agCacheKey) {
        try { const hit = await env.LEADPRO_LICENSES.get(_agCacheKey); if (hit) return corsResponse(hit, 200); } catch (eAg) {}
      }
      let perfByDate, fbByDate;
      try {
        [perfByDate, fbByDate] = await Promise.all([_readPerfByCentralDay(env, dates), _readFeedbackByCentralDay(env, dates)]);
      } catch (e) {
        return corsResponse(JSON.stringify({ error: e.message }), 500);
      }
      const perfRows = [], fbRows = [];
      for (const d of dates) { perfRows.push(...perfByDate[d]); fbRows.push(...fbByDate[d]); }
      const _agBody = JSON.stringify({
        from: dates[0], to: dates[dates.length - 1], dates, tz: 'America/Chicago',
        capped: toParam > dates[dates.length - 1],
        ..._agentBreakdown(perfRows, fbRows),
      });
      if (_agCacheKey) { try { await env.LEADPRO_LICENSES.put(_agCacheKey, _agBody, { expirationTtl: 60 * 60 * 24 * 15 }); } catch (eAp) {} }
      return corsResponse(_agBody, 200);
    }

    // (v7.77) GET /perf?date=YYYY-MM-DD — one Central day of perf: rows plus the tallies the M4
    // cost question, the prefilter decision and the edge-cache decision are waiting on.
    if (request.method === 'GET' && url.pathname.endsWith('/perf')) {
      const dateParam = url.searchParams.get('date') || centralTodayStr();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return corsResponse('{"error":"date must be YYYY-MM-DD (Central day)"}', 400);
      const { startMs, endMs, utcPrefixes } = centralDayUtcWindow(dateParam);
      const rows = [];
      try {
        for (const pfx of utcPrefixes) {
          let cursor;
          do {
            const page = await env.LEADPRO_LICENSES.list({ prefix: 'perf:' + pfx, limit: 1000, ...(cursor ? { cursor } : {}) });
            for (const r of await _kvPageRows(env.LEADPRO_LICENSES, page)) {   // (v7.93) L-10
              if (!r) continue;
              const t = Date.parse(r.ts);
              if (t >= startMs && t < endMs) rows.push(r);
            }
            cursor = page.list_complete ? null : page.cursor;
          } while (cursor);
        }
      } catch (e) {
        return corsResponse(JSON.stringify({ error: e.message }), 500);
      }
      rows.sort((a, b) => (a.ts < b.ts ? -1 : 1));
      return corsResponse(JSON.stringify({ date: dateParam, tz: 'America/Chicago', count: rows.length,
        tallies: _perfTallies(rows), rows }), 200);
    }

    if (request.method === 'GET' && url.pathname.endsWith('/degenerate')) {
      const dateParam = url.searchParams.get('date') || centralTodayStr();
      const { startMs, endMs, utcPrefixes } = centralDayUtcWindow(dateParam);
      const rows = [];
      try {
        for (const pfx of utcPrefixes) {
          let cursor;
          do {
            const page = await env.LEADPRO_LICENSES.list({ prefix: 'degen:' + pfx, limit: 1000, ...(cursor ? { cursor } : {}) });
            for (const e of await _kvPageRows(env.LEADPRO_LICENSES, page)) {   // (v7.93) L-10
              if (!e) continue;
              const t = Date.parse(e.ts);
              if (!(t >= startMs && t < endMs)) continue;
              rows.push(e);
            }
            cursor = page.list_complete ? null : page.cursor;
          } while (cursor);
        }
      } catch (e) {
        return corsResponse(JSON.stringify({ error: e.message }), 500);
      }
      rows.sort((a, b) => (a.ts < b.ts ? 1 : -1));
      // Tallies so the shape of the day is answerable without reading every row. subjectPresent
      // is the one the whole build exists to answer: on a rejected email, did a real subject come
      // back alongside it?
      // (v7.73) SPLIT ON THE RIGHT AXIS. v7.72 counted "was there a top-level subject", and the
      // first afternoon of real rows proved that separates nothing: a double-encoded email arrived
      // WITHOUT a top-level subject and a genuine abandonment arrived WITH one. What distinguishes
      // them is whether the email field was itself a JSON envelope, which the shape now records.
      // (v7.74) A TALLY THAT READS ONLY ITS OWN BUILD'S ROWS IS A TALLY THAT LIES, and this is the
      // SECOND wrong summary over the same counter in two days. v7.73 introduced shape.emailIsJson
      // and keyed the split on it — correct for rows v7.73 writes, and silently wrong for every row
      // v7.72 already had in KV. On 9/8 that put the four pre-deploy double-encoded rows into the
      // abandoned bucket and reported 3/6 where the raw rows plainly say 7/2. The rows were right
      // both times; only my reading of them was not.
      // The fix is a LADDER, most authoritative first, and a row that answers to none of it is
      // counted as unclassified rather than guessed into a bucket:
      //   1. outcome 'repaired'  — definitionally the double-encoded shape; it is all the unwrap
      //                            rescues, and its sample is the literal '(unwrapped)'.
      //   2. shape.emailIsJson   — present from v7.73 on. Checked for PRESENCE, not truthiness, so
      //                            a legitimate 0 is a verdict and not a fall-through.
      //   3. the sample's first character — a pre-v7.73 row still carries the field value, and it
      //                            begins '{' exactly when the field was an envelope. Derived, and
      //                            said to be derived, rather than assumed.
      // byFinish lowercases for the same reason: fold what is already stored, do not require a
      // backfill to make an old row readable.
      const byField = {}, byModel = {}, byFinish = {}, byOutcome = {};
      let doubleEncoded = 0, abandoned = 0, unclassified = 0;
      for (const r of rows) {
        byField[r.field]          = (byField[r.field]          || 0) + 1;
        byModel[r.model]          = (byModel[r.model]          || 0) + 1;
        const _fin = String(r.finish || '?').toLowerCase();
        byFinish[_fin] = (byFinish[_fin] || 0) + 1;
        byOutcome[r.outcome || 'rejected'] = (byOutcome[r.outcome || 'rejected'] || 0) + 1;
        if (r.field !== 'email') continue;
        let nested = null;
        if (r.outcome === 'repaired') nested = true;
        else if (r.shape && typeof r.shape.emailIsJson === 'number') nested = !!r.shape.emailIsJson;
        else if (typeof r.sample === 'string' && r.sample) nested = r.sample.trim().startsWith('{');
        if (nested === true) doubleEncoded++;
        else if (nested === false) abandoned++;
        else unclassified++;
      }
      return corsResponse(JSON.stringify({
        date: dateParam, tz: 'America/Chicago', count: rows.length,
        byField, byModel, byFinish,
        byOutcome,
        emailShapes: { doubleEncoded, abandoned, unclassified },
        rows,
      }), 200);
    }

    if (request.method === 'POST' && url.pathname.endsWith('/feedback')) {
      let fb;
      try { fb = await request.json(); }
      catch { return corsResponse('{"error":"Invalid JSON"}', 400); }
      if (!fb || !fb.id || !fb.rating) return corsResponse('{"error":"Missing required fields"}', 400);
      let _fbUser = null;   // (v7.84) the license holder -- who pressed Generate; never the key
      if (env.REQUIRE_LICENSE === 'true') {
        const fbAuth = await validateLicenseRecord(fb.licenseKey, env);
        if (!fbAuth.valid) return corsResponse('{"error":"Unauthorized: valid licenseKey required"}', 403);
        _fbUser = (fbAuth.record && fbAuth.record.agentName) || null;
      } else if (!fb.licenseKey) {
        console.log('[FEEDBACK] no licenseKey in payload (REQUIRE_LICENSE off — fleet-readiness signal)');
      } else {
        try { const a = await validateLicenseRecord(fb.licenseKey, env); if (a.valid && a.record) _fbUser = a.record.agentName || null; } catch (eFu) {}
      }
      const fbKey = `feedback:${new Date().toISOString()}:${fb.id}`;
      const fbValue = JSON.stringify({
        id:         fb.id,
        ts:         fb.ts || new Date().toISOString(),
        rating:     fb.rating,
        signal:     fb.signal     || 'unknown',
        trigger:    fb.trigger    || 'unknown',
        regenCount: fb.regenCount || 0,
        chipCount:  fb.chipCount  || 0,
        chipsUsed:  fb.chipsUsed  || [],
        // (v7.58) The generation this row rates. Opaque proxy-minted UUID — no lead or customer
        // data, so it sits inside the v9.7.489 posture without argument. Omitted when absent so
        // pre-v9.7.564 rows keep exactly the shape they have today; `workerRequestId` present is
        // itself the marker that a row is correlatable.
        ...(fb.workerRequestId ? { workerRequestId: String(fb.workerRequestId).slice(0, 64) } : {}),
        // (v7.76) WHICH BUILD WROTE THIS ROW. A version string, not customer data. Same treatment
        // as workerRequestId above: clamped, and omitted when absent so a pre-v9.7.684 extension
        // produces exactly the row it produces today. Its presence is the marker that the row can
        // be attributed at all, which is what makes "is a stale build in the field?" a filter
        // instead of a deduction from which fields happen to be missing.
        ...(fb.extensionVersion ? { extensionVersion: String(fb.extensionVersion).slice(0, 24) } : {}),
        // (v7.84) WHO PRESSED GENERATE -- the license holder, not meta.agent (the lead's BD Agent). Omitted when absent.
        ...(_fbUser ? { user: String(_fbUser).slice(0, 60) } : {}),
        meta:       fb.meta       || {},
        ...((fb.drafts && typeof fb.drafts === 'object') ? { drafts: fb.drafts } : {})
      });
      try {
        await env.LEADPRO_LICENSES.put(fbKey, fbValue, { expirationTtl: 60 * 60 * 24 * 90 });
        console.log(`[FEEDBACK] ${fb.rating} | ${fb.signal} | ${(fb.meta||{}).store||'?'} | chips: ${(fb.chipsUsed||[]).join(',') || 'none'}${fb.drafts ? ' | +drafts' : ''} | build: ${fb.extensionVersion || '(unstamped)'}`);
        return corsResponse('{"ok":true}', 200);
      } catch(e) {
        console.error('[FEEDBACK] KV write failed:', e.message);
        return corsResponse('{"error":"KV write failed"}', 500);
      }
    }

    // ── (v7.55) POST /commit-comprehension ────────────────────────────────────────
    // Durable storage for the Phase 2 observer (extension v9.7.559). The observer's whole
    // purpose is to answer "how often do the regex and the comprehension pass disagree, and in
    // which direction" off LIVE traffic — and a console line cannot produce a sample. Same
    // shape, same validation discipline and the same 90-day TTL as /feedback above.
    //
    // PRIVACY POSTURE IS THE v9.7.489 ONE, NOT A NEW ONE: the row carries CRM RECORD LOCATORS
    // (autoLeadId, customerId, dealerId, leadSource) so Gil can open the lead in VinSolutions
    // and read the actual notes there. No customer contact data, and no CRM note text — the
    // note content stays in the CRM, exactly as the feedback rows do.
    // ONE DELIBERATE EXCEPTION, and it is narrow: when the comprehension quote FAILED
    // verification, the unverified string is stored (capped). That text is MODEL-GENERATED and
    // by definition does NOT appear in the lead, so opening the lead cannot recover it — it is
    // the one thing a QUOTE-FABRICATED row could not be audited without. Verified quotes are
    // never stored; their length is enough, because the note itself is in the CRM.
    if (request.method === 'POST' && url.pathname.endsWith('/commit-comprehension')) {
      let cc;
      try { cc = await request.json(); }
      catch { return corsResponse('{"error":"Invalid JSON"}', 400); }
      // (v7.57) NO-REGEX-VERDICT added for extension v9.7.563: the regex path is gated off on
      // showroom-followup and note-free leads, and a row where it never ran is not a
      // disagreement. Storing it under its own name keeps it out of the disagreement rate.
      // (v7.58) PROBE-FAILED added for extension v9.7.564: the probe call itself did not return a
      // usable answer, so there is no comprehension verdict to compare. Before this existed the
      // failure arrived here wearing AGREE-NONE, because SAFE_FALLBACK_TEXT parses cleanly and
      // simply has no "kind" key. Stored under its own name so a dead probe is countable rather
      // than inflating agreement.
      const CC_DELTAS = ['AGREE-COMMITMENT', 'AGREE-NONE', 'DISAGREE-REGEX-ONLY',
                         'DISAGREE-COMPREHENSION-ONLY', 'QUOTE-FABRICATED', 'NO-REGEX-VERDICT',
                         'PROBE-FAILED',
                         // (v7.59) Phase 3
                         'AGREE-FIRED', 'NO-COMPREHENSION-VERDICT',
                         // (v7.66) There was nothing for the probe to read — a determinate
                         // "none", not a failure. Kept distinct from NO-COMPREHENSION-VERDICT
                         // so the report stops filing the most common lead state as a defect.
                         'NO-CUSTOMER-TEXT'];
      // (v7.59) Clamped to the three known detectors. A row with no detector is 'verbal-commit',
      // which is what every pre-v9.7.566 row is by construction — they predate the other two.
      const CC_DETECTORS = ['verbal-commit', 'day-lock', 'off-franchise'];
      // Named so the substitution can be logged rather than performed in an expression. A row
      // arriving with no detector is not the same thing as a row that named one, and the
      // difference has to be visible at the moment it is erased.
      // (v7.68) TAKES cc.id, NOT requestId. v7.67 passed `requestId`, which is declared 254 lines
      // BELOW this handler (line ~1587) in a branch /commit-comprehension returns before reaching.
      // `const` hoists but stays uninitialised, so every call threw
      //   ReferenceError: Cannot access 'requestId' before initialization
      // and EVERY /commit-comprehension POST 500'd from the moment v7.67 deployed — 93 of 93 on
      // 8/26, zero rows stored, the report reading "No comprehension verdicts recorded for this
      // date". The extension was sending correctly the whole time.
      // Same class as the v7.64 isEscalation/reqEffort crash: a name that is not in scope where it
      // is used. That one was a wrong name, this one a declaration order — and BOTH shipped past
      // suites that only checked the code was present. cc.id is the generation id off the payload
      // being validated three lines above, so it is in scope AND ties the log to the generation.
      const _ccDetector = (raw, rid) => {
        const v = String(raw || '');
        if (CC_DETECTORS.indexOf(v) >= 0) return v;
        console.log(`[${rid}] [COMMIT-COMP] detector DEFAULTED to verbal-commit — the row arrived `
          + `with ${v ? 'an unrecognised detector "' + v.slice(0, 24) + '"' : 'NO detector field'}. `
          + `Pre-v9.7.566 rows are verbal-commit by construction; a MODERN build doing this is a bug.`);
        return 'verbal-commit';
      };
      // (v7.60) Each detector answers in its OWN vocabulary. Unrecognised still collapses to
      // 'none' — this is still a clamp, it just knows what each detector is allowed to say.
      const CC_WEEKDAYS = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
      const ccKind = (detector, raw) => {
        const v = String(raw == null ? '' : raw).trim().toLowerCase();
        if (!v || v === 'none' || v === 'null') return 'none';
        if (detector === 'day-lock')      return CC_WEEKDAYS.indexOf(v) >= 0 ? v : 'none';
        // A make is model-authored text, so it is bounded by shape and length rather than trusted.
        // A manufacturer name is not customer data — the v9.7.489 posture is unaffected.
        if (detector === 'off-franchise') return /^[a-z][a-z0-9 .-]{0,23}$/.test(v) ? v : 'none';
        return (v === 'firm' || v === 'soft') ? v : 'none';
      };
      if (!cc || !cc.id || !cc.delta) return corsResponse('{"error":"Missing required fields"}', 400);
      if (CC_DELTAS.indexOf(cc.delta) < 0) return corsResponse('{"error":"Unknown delta"}', 400);
      if (env.REQUIRE_LICENSE === 'true') {
        const ccAuth = await validateLicenseRecord(cc.licenseKey, env);
        if (!ccAuth.valid) return corsResponse('{"error":"Unauthorized: valid licenseKey required"}', 403);
      } else if (!cc.licenseKey) {
        console.log('[COMMIT-COMP] no licenseKey in payload (REQUIRE_LICENSE off — fleet-readiness signal)');
      }
      const ccMeta = (cc.meta && typeof cc.meta === 'object') ? cc.meta : {};
      // Server timestamp in the key, same reason as /feedback: a client-chosen ts+id could
      // otherwise overwrite another row. The client ts is preserved in the value.
      const ccKey = `commit:${new Date().toISOString()}:${cc.id}`;
      const ccValue = JSON.stringify({
        id:             String(cc.id).slice(0, 80),
        ts:             cc.ts || new Date().toISOString(),
        delta:          cc.delta,
        regexFired:     !!cc.regexFired,
        regexRan:       cc.regexRan !== false,
        regexQuoteLen:  Number(cc.regexQuoteLen) || 0,
        // (v7.58) Did the probe actually answer? Absent on every row written before v9.7.564,
        // and that absence is the point: those rows were all produced by a probe that could not
        // succeed, so `probeOk !== true` is the exact shape test for "not trustworthy". Stored
        // as a tri-state rather than coerced with !! so the pre-fix rows stay distinguishable
        // from a genuine false.
        // (v7.67) THE DEFAULT IS NOW AUDIBLE. This line silently rewrote a missing detector to
        // 'verbal-commit' and stored it as a real value — so every layer downstream saw a
        // legitimate-looking row and the reporter's own "Defaulted" column correctly read 0,
        // because the substitution happened HERE, one layer above it.
        // That hid a three-week extension bug: the COMMERCIAL build never sent `detector` at all
        // (the v9.7.566 hunk missed the mirror), so 806 rows on 8/25 collapsed into verbal-commit
        // and the day-lock / off-franchise numbers appeared to come from the fleet when they came
        // from one dev machine. Two silent defaults in series, with the diagnostic below both.
        // The fallback stays — pre-v9.7.566 rows genuinely are verbal-commit — but it says so.
        detector:       _ccDetector(cc.detector, cc.id),
        // (v7.59) Did this row's detector actually have authority this generation, and which
        // source won. "would have disagreed" and "changed the shipped directive" are different
        // questions and only the second one carries risk.
        authoritative:  !!cc.authoritative,
        sourceUsed:     ['comprehension', 'regex-fallback'].indexOf(cc.sourceUsed) >= 0 ? cc.sourceUsed : '',
        probeOk:        cc.probeOk === undefined ? undefined : !!cc.probeOk,
        // (v7.66) Carried so the reporter can split "nothing to read" from "probe broke"
        // structurally, rather than by pattern-matching probeFailReason prose.
        vacuous:        cc.vacuous === undefined ? undefined : !!cc.vacuous,
        probeFailReason: String(cc.probeFailReason || '').slice(0, 60),
        // (v7.60) Per-detector vocabulary. A clamp that only knows verbal-commit's three values
        // silently converts every day-lock and off-franchise POSITIVE into a negative.
        compKind:       ccKind(CC_DETECTORS.indexOf(cc.detector) >= 0 ? cc.detector : 'verbal-commit', cc.compKind),
        quoteVerified:  !!cc.quoteVerified,
        claimedNote:    cc.claimedNote == null ? null : (Number(cc.claimedNote) || null),
        verifiedNote:   Number(cc.verifiedNote) || 0,
        notesRead:      Number(cc.notesRead) || 0,
        // (v7.56) Note type on both sides — extension v9.7.560 widened both readers from
        // [CALL NOTE] to [CALL NOTE] + [NOTE]. Clamped to the two known tags so an arbitrary
        // string cannot be stored; a type tag is not content and carries no PII.
        regexNoteType:  ['[CALL NOTE]', '[NOTE]'].indexOf(cc.regexNoteType) >= 0 ? cc.regexNoteType : '',
        compNoteType:   ['[CALL NOTE]', '[NOTE]'].indexOf(cc.compNoteType)  >= 0 ? cc.compNoteType  : '',
        callNotesRead:    Number(cc.callNotesRead) || 0,
        generalNotesRead: Number(cc.generalNotesRead) || 0,
        extensionVersion: String(cc.extensionVersion || '').slice(0, 24),
        // Locators only — see the note above.
        meta: {
          autoLeadId: String(ccMeta.autoLeadId || '').slice(0, 32),
          customerId: String(ccMeta.customerId || '').slice(0, 32),
          dealerId:   String(ccMeta.dealerId   || '').slice(0, 16),
          leadSource: String(ccMeta.leadSource || '').slice(0, 64),
          store:      String(ccMeta.store      || '').slice(0, 64)
        },
        ...(cc.quoteVerified === false && cc.unverifiedQuote
            ? { unverifiedQuote: String(cc.unverifiedQuote).slice(0, 300) } : {})
      });
      try {
        await env.LEADPRO_LICENSES.put(ccKey, ccValue, { expirationTtl: 60 * 60 * 24 * 90 });
        console.log(`[COMMIT-COMP] ${CC_DETECTORS.indexOf(cc.detector) >= 0 ? cc.detector : 'verbal-commit'}`
          + ` | ${cc.delta} | regex:${cc.regexFired ? 'fired' : 'none'} | comp:${cc.compKind || 'none'}`
          + ` | auth:${cc.authoritative ? 'ON' : 'off'} src:${cc.sourceUsed || '?'}`
          // (v7.69) THIS LINE CONTRADICTED THE ROW IT WAS WRITTEN BESIDE. It derived its label
          // from probeOk alone and ignored `vacuous` — the field stored 30 lines above for the
          // express purpose of splitting "nothing to read" from "probe broke" STRUCTURALLY rather
          // than by pattern-matching prose. A vacuous row carries probeOk:false, so every lead
          // where the customer has simply never written anything printed as
          // "probe:FAILED the customer has never written anything on this lead".
          // That is not a failure. Extension v9.7.574 returns it WITHOUT spending an API call,
          // stores it as delta NO-CUSTOMER-TEXT, and reporter v1.19 already gives it its own tile
          // and keeps it out of the agreement rate. Storage and report were correct; only this
          // log lied — and on the 8/28 logs it read as 129 probe failures out of 216, which is
          // the majority of a normal BDC day mislabelled as breakage in the one artefact a human
          // actually reads. Named separately now, so the log agrees with the row.
          + ` | probe:${cc.probeOk === undefined ? 'unreported (pre-v9.7.564)'
                : cc.probeOk ? 'ok'
                : cc.vacuous ? 'n/a — nothing to read (' + (cc.probeFailReason || '?') + ')'
                : 'FAILED ' + (cc.probeFailReason || '?')}`
          + ` | ${ccMeta.store || '?'}`);
        return corsResponse('{"ok":true}', 200);
      } catch (e) {
        console.error('[COMMIT-COMP] KV write failed:', e.message);
        return corsResponse('{"error":"KV write failed"}', 500);
      }
    }

    if (request.method === 'POST' && url.pathname.endsWith('/list-licenses')) {
      let body;
      try { body = await request.json(); }
      catch { return corsResponse('{"error":"Invalid JSON"}', 400); }

      const { directorKey } = body || {};
      if (!directorKey) {
        return corsResponse('{"error":"directorKey required"}', 400);
      }
      const auth = await validateLicenseRecord(directorKey, env);
      if (!auth.valid || auth.record.persona !== 'director') {
        return corsResponse(JSON.stringify({ error: 'Unauthorized' }), 403);
      }
      if (!env.LEADPRO_LICENSES) {
        return corsResponse('{"error":"LEADPRO_LICENSES KV not bound"}', 503);
      }
      // (v7.77) LIST LICENSES, AND ONLY LICENSES. See the v7.77 header. One unprefixed list() read
      // the first 1,000 keys of a namespace that also holds commit:, degen:, feedback:, invite: and
      // (from v7.77) perf: rows, parsed every non-feedback row as a "license" with one KV read
      // each, and handed invite rows -- which carry customer email addresses -- back in the list.
      const _lic = await _listLicenseKeys(env);
      const pairs = await Promise.all(
        _lic.keys.map(async k => {
          const v = await env.LEADPRO_LICENSES.get(k.name);
          if (!v) return null;
          try {
            return { licenseKey: k.name, ...JSON.parse(v), ...(k.format !== 'LP-' ? { keyFormat: k.format } : {}) };
          } catch { return null; }
        })
      );
      const records = pairs.filter(Boolean);
      console.log(`[LIST-LICENSES] LP-=${_lic.counts.lp} other-uppercase=${_lic.counts.other} lowercase-lp=${_lic.counts.lowercase}`
        + ` returned=${records.length} listPages=${_lic.pages}`);

      return corsResponse(JSON.stringify({
        ok: true, licenses: records,
        // Keys that are license-shaped but NOT the current LP- format are reported by name, so an
        // older format is visible rather than silently included or silently dropped.
        keyFormats: { lp: _lic.counts.lp, other: _lic.other, lowercase: _lic.lowercase },
      }), 200);
    }

    if (request.method === 'GET' && url.pathname.endsWith('/registry')) {
      const dealerId = url.searchParams.get('dealerId');
      if (!dealerId) {
        return corsResponse('{"error":"dealerId required"}', 400);
      }
      if (!env.LEADPRO_REGISTRY) {
        return corsResponse('{"error":"LEADPRO_REGISTRY KV not bound"}', 503);
      }
      const data = await env.LEADPRO_REGISTRY.get('registry:' + dealerId);
      if (!data) {
        return corsResponse(JSON.stringify({ ok: true, registry: null }), 200);
      }
      try {
        return corsResponse(JSON.stringify({ ok: true, registry: JSON.parse(data) }), 200);
      } catch {
        return corsResponse('{"error":"Corrupt registry data"}', 500);
      }
    }

    // (v7.90) See parseClickPath and the v7.90 header.
    if (request.method === 'GET' && url.pathname.endsWith('/clickpath')) {
      let target;
      try { target = new URL(url.searchParams.get('u') || ''); } catch (e) { return corsResponse('{"error":"u required"}', 400); }
      const cpm = CLICKPATH_PATH_RX.exec(target.pathname);
      if (target.protocol !== 'https:' || !cpm || !/^(?:www\.)?[a-z0-9-]+\.com$/i.test(target.hostname) || target.search || target.port || target.username || target.password) {
        return corsResponse('{"error":"not a click path"}', 400);
      }
      const ac = new AbortController(); const tm = setTimeout(function () { ac.abort(); }, 6000);
      let res;
      try { res = await fetch(target.toString(), { headers: { 'User-Agent': 'Mozilla/5.0 (LeadPro click path reader)' }, redirect: 'manual', signal: ac.signal }); }
      catch (e) { clearTimeout(tm); return corsResponse(JSON.stringify({ ok: false, error: 'fetch failed' }), 200); }
      clearTimeout(tm);
      if (res.status !== 200) return corsResponse(JSON.stringify({ ok: false, status: res.status }), 200);
      const html = (await res.text()).slice(0, 800000);
      return corsResponse(JSON.stringify({ ok: true, lead: cpm[1], sessions: parseClickPath(html, cpm[1]).slice(-12) }), 200);
    }

    // (v7.95) See parseGubagooLead and the v7.95 header.
    if (request.method === 'GET' && url.pathname.endsWith('/gubagoo')) {
      let target;
      try { target = new URL(url.searchParams.get('u') || ''); } catch (e) { return corsResponse('{"error":"u required"}', 400); }
      if (target.protocol !== 'https:' || target.hostname !== GUBAGOO_HOST || !GUBAGOO_PATH_RX.test(target.pathname) || target.search || target.hash
          || target.port || target.username || target.password) {
        return corsResponse('{"error":"not a gubagoo lead link"}', 400);
      }
      const ac = new AbortController(); const tm = setTimeout(function () { ac.abort(); }, 6000);
      let res;
      try { res = await fetch(target.toString(), { headers: { 'User-Agent': 'Mozilla/5.0 (LeadPro lead page reader)' }, redirect: 'manual', signal: ac.signal }); }
      catch (e) { clearTimeout(tm); return corsResponse(JSON.stringify({ ok: false, error: 'fetch failed' }), 200); }
      clearTimeout(tm);
      if (res.status !== 200) return corsResponse(JSON.stringify({ ok: false, status: res.status }), 200);
      const lead = parseGubagooLead((await res.text()).slice(0, 400000));
      if (!lead) return corsResponse(JSON.stringify({ ok: false, error: 'not a lead page' }), 200);
      return corsResponse(JSON.stringify(Object.assign({ ok: true }, lead)), 200);
    }

    if (request.method === 'GET' && url.pathname.endsWith('/valuefact')) {
      const dealerId = url.searchParams.get('dealer') || url.searchParams.get('dealerId');
      if (!dealerId) return corsResponse('{"error":"dealer required"}', 400);
      if (!env.LEADPRO_REGISTRY) return corsResponse('{"error":"LEADPRO_REGISTRY KV not bound"}', 503);
      const raw = await env.LEADPRO_REGISTRY.get('valuefact:' + dealerId);
      const since = url.searchParams.get('since') || '';   // (v7.93) PF-2 step 2
      if (!raw) return _lpVersionedResponse(JSON.stringify({ ok: true, valuefact: null }), since);
      let vf;
      try { vf = JSON.parse(raw); } catch { return _lpVersionedResponse(JSON.stringify({ ok: true, valuefact: null }), since); }
      const today = centralTodayStr();
      if (Array.isArray(vf.incentives)) {
        // (vNEXT — year-aware filtering) Optional ?year=YYYY narrows to that model year ONLY
        // when the client supplies one (parsed from the lead's own Vehicle of Interest field).
        // Lines with NO year tag (older Data Tool exports, or brands/models where year wasn't
        // captured) are treated as year-agnostic and always pass through — additive and
        // backward-compatible with every blob written before this field existed. Omitting
        // ?year entirely reproduces today's exact behavior (all live lines, no year filtering),
        // so any client that hasn't been updated yet keeps working unchanged. Companion to the
        // extension's _lpYearFilterIncentives fix (client-side, already deployed) — this moves
        // the same filter earlier, server-side, once the extension is updated to send ?year=.
        const requestedYear = url.searchParams.get('year');
        const live = vf.incentives.filter(i => {
          if (i.expires && i.expires < today) return false;
          if (requestedYear && i.year && String(i.year) !== String(requestedYear)) return false;
          return true;
        });
        // (v7.70) FRESHNESS WAS UNANSWERABLE FROM OUTSIDE. This projection returned
        // {store, count, incentives} and dropped `generated`, which the POST writes onto every
        // blob — so nothing outside the worker could ask how old a store's incentive data was.
        // On 9/4 that cost a full day: a Kia upload returned 200, the Data Tool's summary table
        // shows only the file you just dropped, the dashboard has no incentive view at all, and
        // the survey script written to answer "is Kia in there?" printed "—" for every store's
        // date because THIS LINE removed it. The data had been correct the whole time.
        // Additive only: `count` keeps its exact meaning (lines that survived filtering) and the
        // extension reads valuefact.incentives, so no existing client changes behaviour.
        // storedCount vs count makes the expiry kill-switch visible — a store whose lines have
        // all lapsed now reads 0 of 110 rather than looking like an empty upload.
        return _lpVersionedResponse(JSON.stringify({ ok: true, valuefact: {
          store: vf.store,
          count: live.length,
          storedCount: vf.incentives.length,
          generated: vf.generated || null,
          incentives: live
        } }), since);
      }
      if (vf.expires && vf.expires < today) return _lpVersionedResponse(JSON.stringify({ ok: true, valuefact: null, stale: true }), since);
      return _lpVersionedResponse(JSON.stringify({ ok: true, valuefact: vf }), since);
    }

    if (request.method === 'GET' && url.pathname.endsWith('/inventory')) {
      const dealerId = url.searchParams.get('dealer') || url.searchParams.get('dealerId');
      if (!dealerId) return corsResponse('{"error":"dealer required"}', 400);
      if (!env.LEADPRO_REGISTRY) return corsResponse('{"error":"LEADPRO_REGISTRY KV not bound"}', 503);
      const raw = await env.LEADPRO_REGISTRY.get('inventory:' + dealerId);
      const since = url.searchParams.get('since') || '';   // (v7.93) PF-2 step 2
      if (!raw) return _lpVersionedResponse(JSON.stringify({ ok: true, inventory: null }), since);
      let inv; try { inv = JSON.parse(raw); } catch { return _lpVersionedResponse(JSON.stringify({ ok: true, inventory: null }), since); }
      return _lpVersionedResponse(JSON.stringify({ ok: true, inventory: inv }), since);
    }

    if (request.method === 'POST' && (url.pathname.endsWith('/inventory') || url.pathname.endsWith('/valuefact'))) {
      const isInv = url.pathname.endsWith('/inventory');
      let body;
      try { body = await request.json(); }
      catch { return corsResponse('{"error":"Invalid JSON"}', 400); }
      const licenseKey = body && body.licenseKey;
      const payload = body && (isInv ? body.inventory : body.valuefacts);
      if (!licenseKey || !payload || !payload.stores) {
        return corsResponse(JSON.stringify({ error: 'licenseKey and ' + (isInv ? 'inventory' : 'valuefacts') + '.stores required' }), 400);
      }
      const auth = await validateLicenseRecord(licenseKey, env);
      if (!auth.valid) return corsResponse(JSON.stringify({ error: 'Unauthorized: ' + auth.error }), 403);
      if (!env.LEADPRO_REGISTRY) return corsResponse('{"error":"LEADPRO_REGISTRY KV not bound"}', 503);

      const keyPfx = isInv ? 'inventory:' : 'valuefact:';
      const gen = payload.generated || new Date().toISOString().slice(0, 10);
      // (v7.70) THE META BLOB WAS REPLACED WHOLESALE AND SO IT LIED. Per-dealer keys are written
      // individually and are correct — a Kia-only upload cannot touch Toyota's record, verified
      // against live KV on 9/4 — but `meta` was rebuilt from the payload alone, so after a
      // single-store upload it claimed the system knew about one store. Nothing reads it today
      // (zero readers in the worker, the dashboard, the reporter or either extension build), so
      // this has cost nothing; it is the only record of "what has been published" and it was
      // wrong in exactly the way that would mislead the first person to open it. Merged now, with
      // each store carrying its OWN generated date and timestamp rather than the batch's, so the
      // blob answers "when was each store last published" instead of "what was in the last file".
      let meta = { updatedAt: Date.now(), pushedBy: licenseKey, stores: {} };
      try {
        const priorRaw = await env.LEADPRO_REGISTRY.get(keyPfx + 'meta');
        if (priorRaw) {
          const prior = JSON.parse(priorRaw);
          if (prior && prior.stores && typeof prior.stores === 'object') meta.stores = prior.stores;
        }
      } catch (eMeta) { /* unreadable prior meta — start clean rather than fail the upload */ }
      meta.generated = gen; // most recent publish, kept for backward compatibility
      const writes = [];
      for (const did of Object.keys(payload.stores)) {
        const s = payload.stores[did];
        let blob, n;
        if (isInv) { n = s.count || (s.units ? s.units.length : 0); blob = { store: s.store, count: n, generated: gen, units: s.units || [] }; }
        else       { n = s.count || (s.incentives ? s.incentives.length : 0); blob = { store: s.store, count: n, generated: gen, incentives: s.incentives || [] }; }
        meta.stores[did] = { store: s.store, count: n, generated: gen, updatedAt: Date.now() };
        writes.push(env.LEADPRO_REGISTRY.put(keyPfx + did, JSON.stringify(blob)));
      }
      writes.push(env.LEADPRO_REGISTRY.put(keyPfx + 'meta', JSON.stringify(meta)));
      await Promise.all(writes);
      return corsResponse(JSON.stringify({ ok: true, type: isInv ? 'inventory' : 'valuefacts', stored: meta.stores, generated: gen }), 200);
    }

    if (request.method === 'POST' && url.pathname.endsWith('/registry')) {
      let body;
      try { body = await request.json(); }
      catch { return corsResponse('{"error":"Invalid JSON"}', 400); }

      const { licenseKey, dealerId, registry } = body || {};
      if (!licenseKey || !dealerId || !registry) {
        return corsResponse('{"error":"licenseKey, dealerId, and registry required"}', 400);
      }
      const auth = await validateLicenseRecord(licenseKey, env);
      if (!auth.valid) {
        return corsResponse(JSON.stringify({ error: 'Unauthorized: ' + auth.error }), 403);
      }
      if (!env.LEADPRO_REGISTRY) {
        return corsResponse('{"error":"LEADPRO_REGISTRY KV not bound"}', 503);
      }
      const toStore = Object.assign({}, registry, { updatedAt: Date.now(), pushedBy: licenseKey });
      await env.LEADPRO_REGISTRY.put('registry:' + dealerId, JSON.stringify(toStore));
      return corsResponse(JSON.stringify({ ok: true, updatedAt: toStore.updatedAt }), 200);
    }

    if (request.method !== 'POST')
      return corsResponse('{"error":"Method not allowed"}', 405);

    const apiKey = env.OPENAI_API_KEY;
    if (!apiKey) return corsResponse('{"error":"Missing API key"}', 500);

    let body;
    try { body = await request.json(); }
    catch { return corsResponse('{"error":"Invalid JSON"}', 400); }

    const systemText = body?.system_instruction?.parts?.[0]?.text;
    const userText   = body?.contents?.[0]?.parts?.[0]?.text;
    if (!systemText || !userText)
      return corsResponse('{"error":"Missing required fields"}', 400);

    let _genAgent = null;   // (v7.83) the rep, for the perf: row, when the license was already looked up here
    if (env.REQUIRE_LICENSE === 'true') {
      const genAuth = await validateLicenseRecord(body.licenseKey, env);
      if (!genAuth.valid) {
        return corsResponse('{"error":"Unauthorized: valid licenseKey required"}', 403);
      }
      _genAgent = (genAuth.record && genAuth.record.agentName) || null;
    } else if (!body.licenseKey) {
      console.log('[GENERATE] no licenseKey in payload (REQUIRE_LICENSE off — fleet-readiness signal)');
    }

    const gen       = body.generationConfig || {};
    const callerMax = clampInt(gen.maxOutputTokens, 200, MAX_TOKEN_CAP, DEFAULT_MAX_TOKENS);
    // (v7.61) The CALLER's request is carried through verbatim; per-model resolution happens in
    // callOpenAI, where the tier is known. Validating here against one flat list is what caused
    // the silent swap — the old check could not distinguish "not a real effort" from "this tier
    // cannot take it", and answered 'low' to both without saying so.
    const reqEffort = String(gen.reasoningEffort || '').toLowerCase() || REASONING_EFFORT;
    if (gen.reasoningEffort && EFFORT_LADDER.indexOf(reqEffort) < 0) {
      console.warn(`[EFFORT] caller asked for "${String(gen.reasoningEffort).slice(0, 16)}" — not a GPT-5.6 effort; using ${REASONING_EFFORT}`);
    }

    const messages = [
      { role: 'system', content: systemText },
      { role: 'user',   content: userText   },
    ];

    const cacheKey = promptCacheKey(systemText);
    // (v7.58) Which validation contract this response is judged under. Absent/unknown => 'draft'.
    const contract = normalizeContract(body.responseContract);

    // (v7.77) THE BUILD THAT ASKED. Extension v9.7.706+ sends extensionVersion on /generate, from the
    // same manifest read as the feedback rows (v9.7.684). Clamped to 24 characters of version-string
    // alphabet; absent means an older extension, and every output below is then byte-identical to
    // v7.76 -- the START line gains nothing and degen: rows gain no key.
    const _phoneAskAtRender = body.phoneAskCheck === 'render';   // (v7.93) PF-6: the extension checks its own draft at render
    const extVer = (typeof body.extensionVersion === 'string')
      ? body.extensionVersion.replace(/[^A-Za-z0-9._+-]/g, '').slice(0, 24) : '';
    // (v7.77) perf: row state, filled in as the request runs and written once, at whichever return
    // it reaches. See _writePerfRow.
    const _perf = _newPerfState(extVer, body.responseContract, systemText, userText);
    // (v7.83) WHO SENT IT. The row gains the license's agentName -- never the key. When the license was not
    // already looked up above, the key rides along unpersisted and is resolved inside waitUntil, after the
    // response, so no generation waits on it (see _writePerfRow).
    if (_genAgent) _perf.agent = String(_genAgent).slice(0, 60);
    else if (typeof body.licenseKey === 'string' && body.licenseKey) _perf._lk = body.licenseKey.slice(0, 64);

    const noEdgeCache = !!body.noEdgeCache;
    const edgeKey = await edgeCacheKey(systemText, userText);
    const cache   = caches.default;
    let edgeHit   = null;
    if (!noEdgeCache) {
      try { edgeHit = await cache.match(edgeKey); } catch (e) { console.warn(`[EDGE-CACHE] lookup error: ${e.message}`); }
    }
    if (edgeHit) {
      const cached = await edgeHit.json();
      cached._edgeCache = 'HIT';
      console.log(`[EDGE-CACHE] HIT`);
      // (v7.77) A HIT is a generation the fleet asked for; without its row the HIT count /perf
      // exists to measure would always read zero. No model ran, so tier is 'edge'.
      _writePerfRow(env, ctx, _perfEdgeHit(_perf));
      return corsResponse(JSON.stringify(cached), 200, { 'X-Edge-Cache': 'HIT' });
    }
    console.log(noEdgeCache ? `[EDGE-CACHE] BYPASS (noEdgeCache)` : `[EDGE-CACHE] MISS`);

    const requestId  = crypto.randomUUID();
    const startTime  = Date.now();
    const authHeader = `Bearer ${apiKey}`;
    _perf.requestId = requestId;
    _perf.edgeCache = noEdgeCache ? 'BYPASS' : 'MISS';

    // (v7.58) `contract` is on this line because its absence is what made the 8/21 incident take
    // a cacheKey hash to diagnose. tokens= is kept for continuity but is MISLEADING and now says
    // so: spec.tokens is set on all three tiers, so `maxTokens = spec.tokens ?? callerMax` never
    // falls through and this number is not what was sent to OpenAI.
    console.log(`[${requestId}] START tokens=${callerMax}(caller; tiers use spec.tokens) effort=${reqEffort} cacheKey=${cacheKey} contract=${contract}`
      + (extVer ? ` ext=${extVer}` : ''));

    let lastError = null;
    let lastTier  = null;
    let lastModel = null;

    // (v7.79) WHICH REQUESTS TAKE A TIER'S draftEffort. All three must hold:
    //   - the caller sent NO reasoningEffort (an explicit value, 'low' included, is always honoured);
    //   - the contract is 'draft' (fact probes already send 'none' themselves);
    //   - the system prompt carries the cache sentinel. Only buildSystemPrompt emits it, so this is
    //     the main draft and the voicemail button (which builds on it). The SMS refine pass and the
    //     translation call have their own short prompts, were NOT in the none-vs-low test, and stay
    //     on REASONING_EFFORT until they are measured.
    // reqEffort itself is untouched, so escalation, the recovery-tier clamp and the START line mean
    // exactly what they did.
    // (v7.81) ...or the SMS refine pass, recognised by the fixed sentence its system prompt opens on.
    const _isSmsRefine = String(systemText || '').indexOf(SMS_REFINE_MARKER) > -1;
    const _effortDefaultable = !gen.reasoningEffort && contract === RESPONSE_CONTRACT_DRAFT
      && (String(systemText || '').indexOf('\u27E6LP_CACHE_BREAKPOINT\u27E7') > -1 || _isSmsRefine);

    for (let i = 0; i < MODEL_CASCADE.length; i++) {
      const spec = MODEL_CASCADE[i];
      // (v7.94) fixedEffort: the effort a tier ALWAYS runs at, whatever the caller asked for -- a regen's 'high', a probe's
      // 'none' or no effort at all. Set on the emergency tier only. It comes before draftEffort, which it would otherwise meet.
      const _tierEffort = spec.fixedEffort ? spec.fixedEffort
        : (_effortDefaultable && spec.draftEffort) ? spec.draftEffort : reqEffort;

      const remaining = TOTAL_BUDGET_MS - (Date.now() - startTime);
      // (v7.40 — S3) Gate on MIN_TIMEOUT_MS + TIMEOUT_SLACK_MS, not MIN_TIMEOUT_MS alone. The
      // next line computes `Math.min(spec.timeout, remaining - TIMEOUT_SLACK_MS)`, so a tier
      // admitted at exactly remaining==2500 actually ran with a 2200ms timeout — 300ms below
      // the floor this gate is expressing. Now a tier is only admitted if it can genuinely get
      // MIN_TIMEOUT_MS after slack. Worst case is unaffected (12000+8000 leaves 4000, still
      // well above 2800).
      if (remaining < MIN_TIMEOUT_MS + TIMEOUT_SLACK_MS) {
        lastError = `Budget exhausted before ${spec.tier} (${remaining}ms remaining)`;
        lastTier  = spec.tier;
        lastModel = spec.model;
        break;
      }

      // (v7.64) AN ESCALATED PRIMARY GETS A BIGGER SLICE, because 12000ms demonstrably is not
      // enough. On 8/23 a regen at 'high' hit PRIMARY FAIL gpt-5.6-luna 12000ms → Timeout on a
      // 62,470-char prompt. Without this the escalation is the worst of both worlds: it spends the
      // full primary budget, produces nothing, and the agent gets the low-effort fallback anyway —
      // paying the latency for reasoning that never lands.
      // The 24000ms TOTAL_BUDGET_MS is NOT raised. 18000 leaves ~5700ms after slack, which the
      // fallback tier can still answer inside; what it squeezes out is the emergency tier. That is
      // the deliberate trade: on a REGEN ONLY, one real high-effort attempt plus one working
      // recovery, rather than three attempts of which the first cannot finish.
      // HONEST LIMIT: we know 'high' needs more than 12000ms; we do NOT know that it needs less
      // than 18000ms. If the next capture shows timeouts at 18000ms too, the answer is to turn the
      // escalation OFF (one constant in the extension), not to keep buying budget.
      // (v7.65) reqEffort, NOT reasoningEffort. v7.64 wrote `reasoningEffort` here — a name that
      // does not exist in this scope; it is the PARAMETER name inside the payload builder, and the
      // tier loop's own variable is reqEffort (declared ~70 lines above). The result was a
      // ReferenceError on EVERY request, thrown before any API call, so the worker returned 500 in
      // ~28ms and nothing generated at all — drafts and probes alike.
      const _escalated = spec.tier === 'primary' && isEscalation(reqEffort);
      const _tierBudget = _escalated ? ESCALATED_PRIMARY_TIMEOUT_MS : spec.timeout;
      if (_escalated) {
        console.log(`[EFFORT] primary budget raised ${spec.timeout}ms → ${_tierBudget}ms for an ` +
          `escalated request (effort="${reqEffort}")`);
      }
      const timeout   = Math.min(_tierBudget, remaining - TIMEOUT_SLACK_MS);
      const maxTokens = spec.tokens ?? callerMax;

      if (_tierEffort !== reqEffort && spec.fixedEffort) {
        console.log(`[EFFORT] ${spec.tier} ${spec.model}: requested "${reqEffort || '(none)'}" → "${_tierEffort}" (tier fixedEffort, v7.94)`);
      } else if (_tierEffort !== reqEffort) {
        console.log(`[EFFORT] ${spec.tier} ${spec.model}: no effort requested on ${_isSmsRefine ? 'the SMS refine pass' : 'a full draft'} → "${_tierEffort}" (tier draftEffort, ${_isSmsRefine ? 'v7.81' : 'v7.79'})`);
      }
      const result = await callOpenAI({
        spec, messages, maxTokens,
        authHeader, timeoutMs: timeout,
        cacheKey, reasoningEffort: _tierEffort, contract,
      });

      if (result.ok) {
        const total = Date.now() - startTime;
        console.log(`[${requestId}] ${spec.tier.toUpperCase()} OK ${spec.model} ${result.latency}ms total=${total}ms finish=${result.finishReason}`);
        if (result.subjectLifted) {
          console.log(`[${requestId}] SUBJECT-LIFTED from=${result.subjectLifted.from} chars=${result.subjectLifted.chars}`);
        }
        logCacheHit(requestId, spec.tier, result.usage, systemText, userText, cacheKey);
        try {
          const _u = result.usage || {};
          Object.assign(_perf, { tier: spec.tier, model: spec.model, latency: result.latency,
            effort: _tierEffort, subjectLifted: !!result.subjectLifted,
            promptTokens:  (typeof _u.prompt_tokens === 'number') ? _u.prompt_tokens : null,
            cachedTokens:  (_u.prompt_tokens_details && typeof _u.prompt_tokens_details.cached_tokens === 'number') ? _u.prompt_tokens_details.cached_tokens : null,
            writtenTokens: (_u.prompt_tokens_details && typeof _u.prompt_tokens_details.cache_write_tokens === 'number') ? _u.prompt_tokens_details.cache_write_tokens : null });
        } catch (e) { /* telemetry must never break a generation */ }
        // (v7.73) A RESCUED GENERATION IS STILL A DEFECT AND MUST STILL BE COUNTED. It now
        // succeeds, so it would vanish from the failure path that recorded it yesterday — and the
        // whole point of measuring this was to see whether the model's behaviour changes. Same
        // key prefix, same export, distinguished by `outcome`.
        if (result.repaired) {
          try {
            const _rpRow = {
              ts: new Date().toISOString(), requestId, tier: spec.tier, model: spec.model,
              latency: result.latency, finish: result.finishRaw || result.finishReason || '',
              field: 'email', outcome: 'repaired', sample: '(unwrapped)',
              repair: result.repaired,
              sysChars: (systemText || '').length, userChars: (userText || '').length,
              effort: _tierEffort, attempt: i,
              ...(extVer ? { extensionVersion: extVer } : {}),
            };
            console.warn(`[${requestId}] DEGENERATE-REPAIRED ${JSON.stringify(_rpRow)}`);
            ctx.waitUntil(env.LEADPRO_LICENSES.put(
              `degen:${_rpRow.ts}:${requestId}`, JSON.stringify(_rpRow),
              _kvRowOpts(JSON.stringify(_rpRow), _rpRow, { expirationTtl: 60 * 60 * 24 * 14 })));   // (v7.93) L-10
          } catch (e) { /* telemetry must never break a generation */ }
        }

        let finalResult  = result;
        let finalModel   = spec.model;
        let finalLatency = result.latency;
        let regenerated  = false;
        let classifyDiag = null;
        let flagged        = false;
        let classifyFailed = false;
        // (v7.75) Why a flagged generation shipped its PRIMARY anyway. Without this, a rejected
        // regen and a regen that never ran look identical in FINAL, which is the shape of problem
        // the v7.48 note above this block was written about.
        let regenRejected  = null;
        let classifyMs     = null;   // (v7.92)

        try {
          const phoneOnFile = scanPhoneOnFile(userText);
          if (phoneOnFile && _phoneAskAtRender) {
            // (v7.93) PF-6: extension 9.7.878+ removes a phone ask from its own draft at render; the draft is not held for this.
            classifyDiag = 'skipped (the extension checks at render)';
            console.log(`[${requestId}] CLASSIFY ${classifyDiag}`);
            _perf.classifier = 'skipped';
          } else if (phoneOnFile) {
            const parsed    = safeJsonParse(result.text);
            const smsText   = (parsed && typeof parsed.sms   === 'string') ? parsed.sms   : '';
            const emailText = (parsed && typeof parsed.email === 'string') ? parsed.email : '';

            if (smsText.length > 20 || emailText.length > 20) {
              // (v7.77) A FAILED CLASSIFICATION IS NOT A "NO". classifyPhoneAsk used to return false on
              // a non-OK response or a throw, so a broken classifier printed sms=NO and looked exactly
              // like a clean draft -- v7.64 hid a 400 on every call that way. It now returns a state;
              // a failure is logged on its own CLASSIFY line with the status or error, sets
              // classifyFailed (which the edge-cache gate already excludes), and counts as no flag for
              // that field, so the behaviour is unchanged: the primary draft is kept.
              const _skip = Promise.resolve({ state: 'no' });
              const _clsT0 = Date.now();   // (v7.92)
              const [smsRes, emailRes] = await Promise.all([
                smsText.length   > 20 ? classifyPhoneAsk(smsText,   authHeader) : _skip,
                emailText.length > 20 ? classifyPhoneAsk(emailText, authHeader) : _skip,
              ]);
              classifyMs = Date.now() - _clsT0;
              const smsFlag   = smsRes.state === 'yes';
              const emailFlag = emailRes.state === 'yes';
              const _cfWord = r => r.state === 'failed' ? 'FAILED' : (r.state === 'yes' ? 'YES' : 'NO');

              classifyDiag = `sms=${_cfWord(smsRes)} email=${_cfWord(emailRes)} phoneOnFile=true`;
              console.log(`[${requestId}] CLASSIFY ${classifyDiag}`);
              _perf.classifier = 'ran';
              if (smsRes.state === 'failed' || emailRes.state === 'failed') {
                classifyFailed = true;
                _perf.classifier = 'failed';
                const _cfWhy = r => r.state !== 'failed' ? 'ok' : (r.status ? 'HTTP ' + r.status : (r.error || 'unknown'));
                console.warn(`[${requestId}] CLASSIFY FAILED sms=${_cfWhy(smsRes)} email=${_cfWhy(emailRes)} (treated as no flag; keeping primary output)`);
              }

              // (v7.48) PREFILTER SHADOW MODE — see PHONE_ASK_PREFILTER_RE. Observes only.
              // wouldSkip=true means a future gated version would have skipped BOTH model calls
              // and saved ~545ms. miss=true means it would have skipped a draft the model
              // flagged — a real phone-ask reaching the agent unregenerated. Ship the gate only
              // once wouldSkip is common AND miss has stayed at zero across real traffic.
              try {
                const pfSms   = smsText.length   > 20 && PHONE_ASK_PREFILTER_RE.test(smsText);
                const pfEmail = emailText.length > 20 && PHONE_ASK_PREFILTER_RE.test(emailText);
                const pfMiss  = (smsFlag && !pfSms) || (emailFlag && !pfEmail);
                // (v7.77) a FAILED verdict is not evidence the prefilter was right; say so in the line.
                const _mv = (flag, r) => r.state === 'failed' ? 'FAILED' : String(flag);
                console.log(`[${requestId}] PREFILTER shadow wouldSkip=${!pfSms && !pfEmail}`
                  + ` pf(sms=${pfSms} email=${pfEmail}) model(sms=${_mv(smsFlag, smsRes)} email=${_mv(emailFlag, emailRes)})`
                  + ` miss=${pfMiss}${pfMiss ? ' <-- WOULD HAVE MISSED A REAL PHONE ASK' : ''}`);
                _perf.prefilterWouldSkip = !pfSms && !pfEmail;
                _perf.prefilterMiss = pfMiss;
              } catch (pfErr) {
                console.warn(`[${requestId}] PREFILTER shadow error: ${pfErr.message || 'unknown'}`);
              }

              if (smsFlag || emailFlag) {
                flagged = true;
                const reasons = [];
                if (smsFlag)   reasons.push('sms flagged');
                if (emailFlag) reasons.push('email flagged');
                console.log(`[${requestId}] REGEN triggered (${reasons.join(', ')})`);

                const regenRemaining = TOTAL_BUDGET_MS - (Date.now() - startTime);
                // (v7.40 — S3) Same floor correction as the main cascade gate above.
                if (regenRemaining >= MIN_TIMEOUT_MS + TIMEOUT_SLACK_MS) {
                  const regenMessages = [
                    { role: 'system',    content: systemText + REGEN_CONSTRAINT_TEXT },
                    { role: 'user',      content: userText },
                    { role: 'assistant', content: result.text },
                    { role: 'user',      content: "Revise the JSON you just returned per the CRITICAL OVERRIDE: remove ONLY the phone-number request and keep every other field, sentence, and status fact identical (including any sold / no-longer-available / deposit / pending-approval status). Return the complete JSON object with all original fields." },
                  ];
                  const regenTimeout = Math.min(spec.timeout, regenRemaining - TIMEOUT_SLACK_MS);

                  const regenResult = await callOpenAI({
                    spec, messages: regenMessages, maxTokens: spec.tokens,
                    authHeader, timeoutMs: regenTimeout,
                    cacheKey, reasoningEffort: _tierEffort,   // (v7.79) the effort of the draft it edits
                  });

                  // (v7.75) regenResult.ok says the HTTP call succeeded. It says nothing about
                  // whether the model honoured "keep every other field identical", and on 9/11 it
                  // did not. The replacement is now conditional on still being the same message.
                  const regenVerdict = regenGuard(result.text, regenResult.text, { sms: smsFlag, email: emailFlag });
                  if (regenResult.ok && !regenVerdict.ok) {
                    regenRejected = regenVerdict.why;
                    console.warn(`[${requestId}] REGEN REJECTED ${spec.model} ${regenResult.latency}ms → ${regenVerdict.why} (keeping primary output)`);
                  } else if (regenResult.ok) {
                    const regenTotal = Date.now() - startTime;
                    console.log(`[${requestId}] REGEN OK ${spec.model} ${regenResult.latency}ms total=${regenTotal}ms`);
                    logCacheHit(requestId, 'regen', regenResult.usage, systemText + REGEN_CONSTRAINT_TEXT, userText, cacheKey);
                    finalResult  = regenResult;
                    finalLatency = regenResult.latency;
                    regenerated  = true;
                  } else {
                    console.warn(`[${requestId}] REGEN FAIL ${spec.model} ${regenResult.latency}ms → ${regenResult.error} (keeping primary output)`);
                  }
                } else {
                  console.warn(`[${requestId}] REGEN SKIPPED — budget exhausted (${regenRemaining}ms remaining)`);
                }
              }
            } else {
              // (v7.48) LOG THE SKIP, DO NOT JUST RECORD IT. Both skip reasons below were
              // already being written to classifyDiag, but the only console.log sits inside the
              // RUNNING branch above — so a skip was invisible in worker logs and surfaced only
              // popup-side via [LP WORKER CLASSIFIER] reading envelope._classify. On the 8/8 log
              // that made one of three generations unexplainable: it showed FINAL total ==
              // PRIMARY total with no CLASSIFY line, and nothing in the log could say which of
              // the two gates skipped it. Without this line the classifier's run rate cannot be
              // measured worker-side, and the run rate is exactly what sizes the prefilter below.
              classifyDiag = `skipped (sms+email too short)`;
              console.log(`[${requestId}] CLASSIFY ${classifyDiag}`);
              _perf.classifier = 'skipped';
            }
          } else {
            classifyDiag = `skipped (no phone on file)`;
            console.log(`[${requestId}] CLASSIFY ${classifyDiag}`);
            _perf.classifier = 'skipped';
          }
        } catch (err) {
          console.warn(`[${requestId}] CLASSIFY ERROR → ${err.message || 'unknown'} (keeping primary output)`);
          classifyDiag = `error: ${(err.message || 'unknown').slice(0, 60)}`;
          classifyFailed = true;
          _perf.classifier = 'failed';
        }

        const finalTotal = Date.now() - startTime;
        console.log(`[${requestId}] FINAL total=${finalTotal}ms regenerated=${regenerated} flagged=${flagged} classifyFailed=${classifyFailed}`
          + (regenRejected ? ` regenRejected="${regenRejected}"` : '') + (classifyMs !== null ? ` classifyMs=${classifyMs}` : ''));

        const envelope = wrapAsGemini(finalResult, finalModel);
        // (v7.58) THE SUCCESS ENVELOPE NOW CARRIES ITS requestId. Until this line it existed only
        // in Worker logs, so a /feedback row could never be tied to the generation it rated —
        // "did the agent copy THIS draft" was not an answerable question from stored data, only
        // an inference from timestamps. The extension echoes this back on the feedback row.
        // It is an opaque UUID: no lead data, no customer data, nothing to scrub.
        envelope._requestId = requestId;
        if (i > 0) envelope[`_${spec.tier}Used`] = true;
        if (regenerated)  envelope._regenerated = true;
        if (classifyDiag) envelope._classify    = classifyDiag;

        envelope._edgeCache = 'MISS';

        const envelopeJson = JSON.stringify(envelope);
        _writePerfRow(env, ctx, Object.assign(_perf, { total: finalTotal, regenerated, regenRejected: !!regenRejected }));

        // (v7.75) regenRejected implies flagged, so this gate already excluded the case; the term
        // is added so the intent survives a future edit to either flag rather than relying on one
        // implying the other.
        if (i === 0 && !regenerated && !flagged && !classifyFailed && !regenRejected) {
          try {
            const cacheResponse = new Response(envelopeJson, {
              headers: { 'Content-Type': 'application/json', 'Cache-Control': `s-maxage=${EDGE_CACHE_TTL}` },
            });
            ctx.waitUntil(
              cache.put(edgeKey, cacheResponse)
                .then(() => console.log(`[EDGE-CACHE] STORED ttl=${EDGE_CACHE_TTL}s`))
                .catch(e => console.warn(`[EDGE-CACHE] store error: ${e.message}`))
            );
          } catch (e) { console.warn(`[EDGE-CACHE] store setup error: ${e.message}`); }
        }

        return corsResponse(envelopeJson, 200, {
          'X-Request-ID':    requestId,
          'X-Model':         finalModel,
          'X-Tier':          spec.tier,
          'X-Total-Latency': String(finalTotal),
          'X-Regenerated':   regenerated ? 'true' : 'false',
          'X-Edge-Cache':    'MISS',
        });
      }

      console.warn(`[${requestId}] ${spec.tier.toUpperCase()} FAIL ${spec.model} ${result.latency}ms${result.status ? ` status=${result.status}` : ''} → ${result.error}`);
      // (v7.87) why, kept on the perf: row -- a kind, never the message text
      try {
        const _pf = (_perf.fails = _perf.fails || []);
        if (_pf.length < 4) _pf.push({ tier: spec.tier, model: spec.model, ms: result.latency, status: result.status || null,
          kind: _lpFailKind(result.status, result.error) });
      } catch (eFk) { /* telemetry must never break a generation */ }

      // (v7.72) A DAY OF SAMPLES, ON DEMAND. This rejection has been visible only as a Worker
      // console line, and Worker logs are not retained — so "get me a day of these" has meant
      // catching them live. One record per rejection now lands in KV beside the feedback rows and
      // GET /degenerate returns the day. Nothing about the generation changes: this runs AFTER the
      // failure is already decided, inside its own try, on ctx.waitUntil, so a KV problem cannot
      // slow or break a draft that is already on its way to the next tier.
      // WHAT IS STORED: lengths, the model, the finish reason, the prompt sizes, and the SAME
      // 40-char sample the log line has carried since v7.47 — a value the guard has already judged
      // degenerate, so in practice "subject", "{", or a JSON fragment. If a sample ever turns out
      // to be real prose, that IS the finding and it is 40 characters of our own draft, not of
      // customer input. No prompt text, no lead data, no contact data.
      if (result.degenerate) {
        try {
          const _dgRow = {
            ts:        new Date().toISOString(),
            requestId, tier: spec.tier, model: spec.model,
            latency:   result.latency,
            finish:    result.degenerate.finish || '',
            field:     result.degenerate.field,
            outcome:   'rejected',
            sample:    result.degenerate.sample,
            shape:     result.degenerate.shape || null,
            sysChars:  (systemText || '').length,
            userChars: (userText   || '').length,
            effort:    _tierEffort,
            attempt:   i,
            ...(extVer ? { extensionVersion: extVer } : {}),
          };
          console.warn(`[${requestId}] DEGENERATE ${JSON.stringify(_dgRow)}`);
          ctx.waitUntil(env.LEADPRO_LICENSES.put(
            `degen:${_dgRow.ts}:${requestId}`, JSON.stringify(_dgRow),
            _kvRowOpts(JSON.stringify(_dgRow), _dgRow, { expirationTtl: 60 * 60 * 24 * 14 })));   // (v7.93) L-10
        } catch (e) { /* telemetry must never break a generation */ }
      }

      lastError = result.error;
      lastTier  = spec.tier;
      lastModel = spec.model;

      if (result.fatal) break;
    }

    _writePerfRow(env, ctx, Object.assign(_perf, { tier: 'exhausted', model: lastModel || null, total: Date.now() - startTime }));
    return safeFallback(requestId, startTime, { lastError, lastTier, lastModel, contract });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(syncValueFacts(env));
  },
};

async function handleAppointmentInvite(request, env) {
  try {
    return await _handleAppointmentInviteInner(request, env);
  } catch (err) {
    console.error('[INVITE] Unhandled error:', err && err.message, err && err.stack);
    return corsResponse(JSON.stringify({ error: 'Internal error: ' + (err && err.message || 'unknown') }), 500);
  }
}

async function _handleAppointmentInviteInner(request, env) {
  let payload;
  try { payload = await request.json(); }
  catch { return corsResponse('{"error":"Invalid JSON"}', 400); }

  // (v7.36) License enforcement — this was the ONE Worker route with no licenseKey check,
  // leaving /appointment-invite an open relay for dealership-branded invite emails via
  // Resend to anyone who found the URL. Extension v9.7.462/457 now attaches the key via
  // _lpAttachLicense on invite sends; this mirrors the exact /generate (:616) and
  // /feedback (:428) pattern, including the fleet-readiness log while REQUIRE_LICENSE is
  // off, so the reporter/console shows exactly which agents still run pre-462/457 builds
  // before the flag is flipped. Same flag governs all three routes — one flip, no
  // per-route sequencing.
  if (env.REQUIRE_LICENSE === 'true') {
    const invAuth = await validateLicenseRecord(payload.licenseKey, env);
    if (!invAuth.valid) {
      return corsResponse('{"error":"Unauthorized: valid licenseKey required"}', 403);
    }
  } else if (!payload.licenseKey) {
    console.log('[INVITE] no licenseKey in payload (REQUIRE_LICENSE off — fleet-readiness signal)');
  }

  const required = ['customerName', 'customerEmail', 'date', 'time', 'dealerId'];
  const missing = required.filter(f => !payload[f]);
  if (missing.length) {
    return corsResponse(JSON.stringify({ error: `Missing fields: ${missing.join(', ')}` }), 400);
  }

  const dealer = DEALER_INFO[String(payload.dealerId)];
  if (!dealer) {
    return corsResponse(JSON.stringify({ error: `Unknown dealerId: ${payload.dealerId}` }), 400);
  }

// ═══════════════════════════════════════════════════════════════════════════
// APPOINTMENT INVITE REBUILD (2026-07-28). Fixes: (1) timezone bug — invites
// went out 5-6 hours early because appointment times were run through a bare
// new Date() with no offset, which Cloudflare's UTC runtime parsed as UTC;
// (2) unescaped commas in dealer addresses (RFC 5545); (3) METHOD:REQUEST
// with no organizer/attendee — replaced with the correct PUBLISH default;
// (4) branded HTML email with the correct dealer logo embedded inline via
// Resend's CID mechanism (no external hosting to break) — was plain text
// only before. Everything else in this file (license/auth, /generate,
// /feedback, aggregate, etc.) is untouched. See DEPLOY_NOTES.md.
// ═══════════════════════════════════════════════════════════════════════════

  // (FIX) Parse the wall-clock digits directly — no Date() timezone guessing.
  var wcStart = parseWallClock(payload.date, payload.time);
  if (!wcStart) {
    return corsResponse('{"error":"Invalid date/time"}', 400);
  }
  var wcEnd = addMinutesWallClock(wcStart, 60);

  const icsContent = buildICS({
    customerName: payload.customerName,
    wcStart, wcEnd,
    dealerName:  dealer.name,
    address:     dealer.address,
    mapsUrl:     dealer.mapsUrl,
    vehicleText: payload.vehicleText,
  });

  const sent = await sendAppointmentInvite(env, {
    customerName:  payload.customerName,
    customerEmail: payload.customerEmail,
    dealerName:    dealer.name,
    dealerId:      payload.dealerId,
    address:       dealer.address,
    mapsUrl:       dealer.mapsUrl,
    vehicleText:   payload.vehicleText,
    wcStart,
    icsContent,
  });

  if (env.LEADPRO_LICENSES) {
    // (FIX) The old log called dtstart.toISOString() on a Date object that was
    // itself miscalculated by the same bug this patch fixes — so every past KV
    // record's dtstart field has ALSO been wrong by the same 5-6 hours. Going
    // forward, log an explicit, correct, DST-aware Central offset instead of a
    // bare Z-suffixed value that invites the same misreading.
    await env.LEADPRO_LICENSES.put(
      `invite:${payload.leadId || 'unknown'}:${Date.now()}`,
      JSON.stringify({
        leadId: payload.leadId || null,
        dealerId: payload.dealerId,
        customerEmail: payload.customerEmail,
        dtstartCentral: centralIsoString(wcStart), // e.g. "2026-07-29T10:30:00-05:00"
        sent,
        timestamp: new Date().toISOString(), // this one IS a real instant — correct as-is
      }),
      { expirationTtl: 60 * 60 * 24 * 90 }
    );
  }

  return corsResponse(JSON.stringify({ success: sent }), sent ? 200 : 502);
}

const LOGO_ASSETS = {
  '6189': { // Community Toyota
    filename: 'toyota-baytown.jpg',
    contentType: 'image/jpeg',
    contentId: 'dealer-logo-6189',
    base64: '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',
  },
  '6190': { // Community Kia
    filename: 'kia-baytown.jpg',
    contentType: 'image/jpeg',
    contentId: 'dealer-logo-6190',
    base64: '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',
  },
  '6191': { // Community Honda
    filename: 'honda-baytown.jpg',
    contentType: 'image/jpeg',
    contentId: 'dealer-logo-6191',
    base64: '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',
  },
  '24399': { // Community Honda Lafayette
    filename: 'honda-lafayette.jpg',
    contentType: 'image/jpeg',
    contentId: 'dealer-logo-24399',
    base64: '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',
  },
  '21135': { // Audi Lafayette
    filename: 'audi-lafayette.jpg',
    contentType: 'image/jpeg',
    contentId: 'dealer-logo-21135',
    base64: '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',
  },
};

function escapeICSText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\n|\r/g, '\\n');
}

const CENTRAL_VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Central Standard Time',
  'X-LIC-LOCATION:America/Chicago',
  'BEGIN:STANDARD',
  'DTSTART:20241103T020000',
  'RRULE:FREQ=YEARLY;BYDAY=1SU;BYMONTH=11',
  'TZNAME:CST',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0600',
  'END:STANDARD',
  'BEGIN:DAYLIGHT',
  'DTSTART:20250309T020000',
  'RRULE:FREQ=YEARLY;BYDAY=2SU;BYMONTH=3',
  'TZNAME:CDT',
  'TZOFFSETFROM:-0600',
  'TZOFFSETTO:-0500',
  'END:DAYLIGHT',
  'END:VTIMEZONE',
].join('\r\n');

function parseWallClock(dateStr, timeStr) {
  var dm = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  var tm = String(timeStr || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!dm || !tm) return null;
  return {
    y: +dm[1], mo: +dm[2], d: +dm[3],
    h: +tm[1], mi: +tm[2],
  };
}

function icsLocalString(wc) {
  var p2 = function(n){ return String(n).padStart(2, '0'); };
  return '' + wc.y + p2(wc.mo) + p2(wc.d) + 'T' + p2(wc.h) + p2(wc.mi) + '00';
}

function addMinutesWallClock(wc, minutes) {
  var ms = Date.UTC(wc.y, wc.mo - 1, wc.d, wc.h, wc.mi) + minutes * 60000;
  var d = new Date(ms);
  return {
    y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(),
    h: d.getUTCHours(), mi: d.getUTCMinutes(),
  };
}

function formatWallClockHuman(wc) {
  var WD = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var MO = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var d = new Date(Date.UTC(wc.y, wc.mo - 1, wc.d, wc.h, wc.mi));
  var h12 = wc.h % 12; if (h12 === 0) h12 = 12;
  var mer = wc.h < 12 ? 'AM' : 'PM';
  var mi2 = String(wc.mi).padStart(2, '0');
  return {
    weekday: WD[d.getUTCDay()],
    dateStr: MO[wc.mo - 1] + ' ' + wc.d,
    timeStr: h12 + ':' + mi2 + ' ' + mer,
    full: WD[d.getUTCDay()] + ', ' + MO[wc.mo - 1] + ' ' + wc.d + ' at ' + h12 + ':' + mi2 + ' ' + mer,
  };
}

function centralIsoString(wc) {
  var nthSunday = function(year, month, n) { // month: 1-12, returns UTC-anchored day-of-month
    var d = new Date(Date.UTC(year, month - 1, 1));
    var firstSunday = 1 + ((7 - d.getUTCDay()) % 7);
    return firstSunday + (n - 1) * 7;
  };
  var marchSecondSunday = nthSunday(wc.y, 3, 2);
  var novFirstSunday = nthSunday(wc.y, 11, 1);
  var isDST = (wc.mo > 3 && wc.mo < 11)
    || (wc.mo === 3 && wc.d >= marchSecondSunday)
    || (wc.mo === 11 && wc.d < novFirstSunday);
  var offset = isDST ? '-05:00' : '-06:00';
  var p2 = function(n){ return String(n).padStart(2, '0'); };
  return wc.y + '-' + p2(wc.mo) + '-' + p2(wc.d) + 'T' + p2(wc.h) + ':' + p2(wc.mi) + ':00' + offset;
}

function buildICS({ customerName, wcStart, wcEnd, dealerName, address, mapsUrl, vehicleText }) {
  var uid = crypto.randomUUID() + '@mycommunityauto.com';
  var descRaw = [
    'Thank you for scheduling your visit!',
    vehicleText ? 'Vehicle: ' + vehicleText : '',
    'Directions: ' + mapsUrl,
  ].filter(Boolean).join('\n');

  var vehicleSuffix = vehicleText ? (' for your ' + vehicleText) : '';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Community Auto Group//LeadPro//EN',
    // (FIX) No METHOD line -> defaults to PUBLISH. The old METHOD:REQUEST
    // implied a negotiated meeting invite (organizer/attendee RSVP flow) with
    // no ORGANIZER or ATTENDEE ever supplied — a real mismatch. This is a
    // one-way appointment notice; PUBLISH is what it actually is, and it's
    // what the sample .ics uses.
    CENTRAL_VTIMEZONE,
    'BEGIN:VEVENT',
    'UID:' + uid,
    // DTSTAMP is the one place UTC is CORRECT to use — it means "when was
    // this file generated", which is a real instant, not a wall-clock
    // appointment time. new Date().toISOString() -> Z format is right here.
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    // (FIX) TZID-anchored local time, no UTC conversion anywhere in this path.
    'DTSTART;TZID=Central Standard Time:' + icsLocalString(wcStart),
    'DTEND;TZID=Central Standard Time:' + icsLocalString(wcEnd),
    'SUMMARY:' + escapeICSText(dealerName + ' Appointment - ' + customerName),
    // (FIX) escaped — dealer addresses all contain commas.
    'LOCATION:' + escapeICSText(address),
    'DESCRIPTION:' + escapeICSText(descRaw),
    'STATUS:CONFIRMED',
    'SEQUENCE:0',
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + escapeICSText('Reminder: ' + dealerName + ' appointment' + vehicleSuffix + ' tomorrow'),
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + escapeICSText('Reminder: ' + dealerName + ' appointment' + vehicleSuffix + ' in 1 hour'),
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

function utf8ToBase64(str) {
  var bytes = new TextEncoder().encode(str);
  var binary = '';
  for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function buildEmailHtml({ customerName, dealerName, address, mapsUrl, vehicleText, wcStart, dealerId }) {
  var when = formatWallClockHuman(wcStart);
  var logo = LOGO_ASSETS[String(dealerId)];
  var logoImg = logo
    ? '<img src="cid:' + logo.contentId + '" alt="' + dealerName + '" style="max-width:220px;height:auto;display:block;margin:0 auto 24px;">'
    : '';
  var vehicleRow = vehicleText
    ? '<tr><td style="padding:4px 0;color:#6b7280;font-size:14px;">Vehicle</td></tr>'
      + '<tr><td style="padding:0 0 16px;color:#111827;font-size:16px;font-weight:600;">' + escapeHtml(vehicleText) + '</td></tr>'
    : '';

  return [
    '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Arial,sans-serif;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">',
    '<tr><td align="center">',
    '<table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">',
    '<tr><td style="padding:32px 32px 8px;text-align:center;">',
    logoImg,
    '<h1 style="margin:0 0 4px;font-size:20px;color:#111827;">Your appointment is confirmed</h1>',
    '<p style="margin:0 0 24px;color:#6b7280;font-size:15px;">' + escapeHtml(customerName) + ', we\'ll see you soon.</p>',
    '</td></tr>',
    '<tr><td style="padding:0 32px;">',
    '<table role="presentation" width="100%" style="background:#f9fafb;border-radius:8px;padding:20px;">',
    '<tr><td style="padding:0 4px;">',
    '<table role="presentation" width="100%">',
    '<tr><td style="padding:4px 0;color:#6b7280;font-size:14px;">When</td></tr>',
    '<tr><td style="padding:0 0 16px;color:#111827;font-size:18px;font-weight:700;">' + escapeHtml(when.full) + '</td></tr>',
    '<tr><td style="padding:4px 0;color:#6b7280;font-size:14px;">Where</td></tr>',
    '<tr><td style="padding:0 0 16px;color:#111827;font-size:16px;font-weight:600;">' + escapeHtml(dealerName) + '<br><span style="font-weight:400;color:#374151;font-size:14px;">' + escapeHtml(address) + '</span></td></tr>',
    vehicleRow,
    '</table>',
    '</td></tr>',
    '</table>',
    '</td></tr>',
    '<tr><td style="padding:24px 32px 32px;text-align:center;">',
    '<a href="' + mapsUrl + '" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:15px;font-weight:600;">Get Directions</a>',
    '</td></tr>',
    '<tr><td style="padding:0 32px 28px;text-align:center;">',
    '<p style="margin:0;color:#9ca3af;font-size:12px;">A calendar invite is attached to this email. Reply to this email if you need to reschedule.</p>',
    '</td></tr>',
    '</table>',
    '</td></tr>',
    '</table>',
    '</body></html>',
  ].join('');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

async function sendAppointmentInvite(env, { customerName, customerEmail, dealerName, dealerId, address, mapsUrl, vehicleText, wcStart, icsContent }) {
  if (!env.RESEND_API_KEY) {
    console.warn('[INVITE] RESEND_API_KEY not bound — cannot send');
    return false;
  }

  var icsBase64 = utf8ToBase64(icsContent);
  var attachments = [
    { filename: 'appointment.ics', content: icsBase64 },
  ];
  var logo = LOGO_ASSETS[String(dealerId)];
  if (logo) {
    attachments.push({
      filename: logo.filename,
      content: logo.base64,
      content_id: logo.contentId,
    });
  }

  var html = buildEmailHtml({ customerName, dealerName, address, mapsUrl, vehicleText, wcStart, dealerId });
  var when = formatWallClockHuman(wcStart);

  let res;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.RESEND_API_KEY.trim()}`,
      },
      body: JSON.stringify({
        from: `${dealerName} <appointments@notify.mycommunityauto.com>`,
        to: [customerEmail],
        subject: `Your appointment at ${dealerName} — ${when.dateStr} at ${when.timeStr}`,
        text: `Your appointment at ${dealerName} is confirmed for ${when.full}.\nLocation: ${address}\nDirections: ${mapsUrl}\nSee attached calendar invite.`,
        html: html,
        attachments: attachments,
      }),
    });
  } catch (err) {
    console.warn(`[INVITE] Resend fetch threw: ${err && err.message}`);
    return false;
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    console.warn(`[INVITE] Resend send failed: ${res.status} ${errBody.slice(0, 200)}`);
  }

  return res.ok;
}

function aggregate(entries) {
  // (v1.11/v7.52) RETROACTIVE NORMALISATION. Extension v9.7.541 is what labels a session
// that never rendered a draft as 'incomplete'; rows written by v9.7.540 -- which is what ran on
// 8/11 -- recorded the same thing as 'abandoned'. Re-rendering an old day cannot change what the
// extension already wrote, so those rows would keep inflating the used-rate denominator forever.
// They are identifiable without guessing: _lpFeedbackCaptureMeta runs only after a generation
// succeeds, so an EMPTY meta is positive evidence no draft was ever produced. Normalise here and
// every historical day re-renders correctly. Rows from v9.7.541 onward already carry the right
// rating and pass through untouched.
  entries = (entries || []).map(e => (e && e.rating === 'abandoned' && !(e.meta && Object.keys(e.meta).length))
    ? Object.assign({}, e, { rating: 'incomplete' })
    : e);
  const total = entries.length;
  // (v7.49) 'abandoned' is the extension v9.7.540 rating for a generate the agent never used.
  // Without it here the row lands in `total` but in no bucket, so every rate silently deflates.
  const ratings = { up: 0, weak_up: 0, neutral: 0, down: 0, abandoned: 0, incomplete: 0 };
  // (v7.49) EXPLICIT vs IMPLICIT SPLIT. `rating` alone cannot carry this: the extension's
  // _lpFeedbackDeriveRating returns 'up' BOTH for an explicit thumbs-up and for a copied-as-is
  // draft, distinguished only by `signal`. So ratings.up has always been implicit_copy +
  // explicit_up, and any tile labelled "EXPLICIT" that renders it is overstating by the entire
  // implicit-copy count. Reproduced against real production days: 8/8 implicit_copy=244 +
  // explicit_up=5 -> ratings.up=249 (tile showed 249); 8/10 implicit_copy=445 + explicit_up=63
  // -> ratings.up=508 (tile showed 508). Emit the split so a renderer never has to infer it.
  // The old inference (signals.explicit - ratings.down) is ALSO about to break: it holds only
  // while every 'down' is explicit, and extension v9.7.540 makes implicit rejections reachable
  // for the first time, so that subtraction will start undercounting explicit ups.
  let explicitUp = 0, explicitDown = 0, implicitUp = 0, implicitDown = 0; // (v7.53) implicitDown added
  const signals = { explicit: 0, implicit_copy: 0, implicit_chip_copy: 0, implicit_regen_copy: 0, implicit_regen_no_copy: 0, implicit_chip_no_copy: 0, no_interaction: 0 };
  const byStore = {}, byPersona = {}, byLeadSource = {}, byFlag = {};
  let totalRegens = 0, totalChips = 0;

  for (const e of entries) {
    if (ratings[e.rating] !== undefined) ratings[e.rating]++;
    if (signals[e.signal]  !== undefined) signals[e.signal]++;
    if (e.signal === 'explicit') {
      if (e.rating === 'down') explicitDown++;
      else if (e.rating === 'up' || e.rating === 'weak_up') explicitUp++;
    } else if (e.rating === 'up') implicitUp++;
    else if (e.rating === 'down') implicitDown++;   // (v7.53) regenerated or chipped, then unsent
    totalRegens += e.regenCount || 0;
    totalChips  += e.chipCount  || 0;

    const store = e.meta?.store || 'unknown';
    if (!byStore[store]) byStore[store] = _newBucket();
    _tallyBucket(byStore[store], e.rating, e.signal);

    const persona = e.meta?.persona || 'unknown';
    if (!byPersona[persona]) byPersona[persona] = _newBucket();
    _tallyBucket(byPersona[persona], e.rating, e.signal);

    const ls = e.meta?.leadSource || 'unknown';
    if (!byLeadSource[ls]) byLeadSource[ls] = _newBucket();
    _tallyBucket(byLeadSource[ls], e.rating, e.signal);

    (e.meta?.flags || []).forEach(f => {
      if (!byFlag[f]) byFlag[f] = _newBucket();
      _tallyBucket(byFlag[f], e.rating, e.signal);
    });
  }

  const shipped  = ratings.up + ratings.weak_up + ratings.neutral;
  const firstTry = ratings.up + ratings.weak_up;
  const posRate      = total ? Math.round(100 * shipped  / total) : 0;
  const firstTryRate = total ? Math.round(100 * firstTry / total) : 0;
  const downRate     = total ? Math.round(100 * ratings.down / total) : 0;

  // (v7.49) `engaged` excludes abandoned rows. shippedRate/posRate/firstTryRate keep their
  // existing all-rows denominator -- that is the honest product metric now that the denominator
  // finally contains the drafts nobody used -- while engaged*Rate reproduces the pre-v9.7.540
  // basis so an existing chart series does not appear to collapse on the day the fleet updates.
  // (v7.50) 'incomplete' = extension v9.7.541, a session that never rendered a draft (failed or
  // aborted generate). Not a rejection, so it belongs in no quality denominator.
  const produced            = total - ratings.incomplete;
  const engaged             = produced - ratings.abandoned;
  const engagedShippedRate  = engaged ? Math.round(100 * shipped  / engaged) : 0;
  const engagedFirstTryRate = engaged ? Math.round(100 * firstTry / engaged) : 0;

  return {
    total, posRate, shippedRate: posRate, firstTryRate, downRate,
    shipped, firstTry,
    // (v7.49) Use these for any tile labelled "explicit". explicitUp/explicitDown are the true
    // thumb counts; implicitUp is the copied-as-is count that was being folded in with them.
    // (v7.53) implicitDown completes the set: explicitDown + implicitDown === ratings.down, so a
    // tile can show the honest number AND disclose what the other bucket contains without doing
    // arithmetic of its own. A renderer showing ratings.down under an "EXPLICIT" label is the
    // defect this pair exists to prevent.
    explicitUp, explicitDown, implicitUp, implicitDown,
    engaged, produced, engagedShippedRate, engagedFirstTryRate,
    usedRate: produced ? Math.round(100 * shipped / produced) : 0,
    ratings, signals,
    byStore:      _decorateBuckets(byStore),
    byPersona:    _decorateBuckets(byPersona),
    byLeadSource: _decorateBuckets(byLeadSource),
    byFlag:       _decorateBuckets(byFlag),
    avgRegens: total ? +(totalRegens/total).toFixed(2) : 0,
    avgChips:  total ? +(totalChips/total).toFixed(2)  : 0,
  };
}

async function validateLicenseRecord(licenseKey, env) {
  if (!licenseKey) return { valid: false, error: 'No license key' };

  // (v7.37 fix) Normalize before any comparison/lookup. Confirmed real gap: provisioned keys
  // are always generated uppercase (the charset in /provision-license is A-Z/2-9 only), but
  // nothing anywhere -- client login form, this function, the KV .get() itself -- ever
  // normalized case or stray whitespace on the way in. A KV lookup is an exact string match,
  // so an agent who typed a freshly-issued key in lowercase (nothing in the UI told them it
  // was case-sensitive) got a silent, correct-looking "License not found" rejection on a key
  // that was, in fact, valid. Trim + uppercase once here so every caller (login, provisioning
  // auth check, invite/generate/feedback enforcement) benefits without duplicating the fix.
  const key = String(licenseKey).trim().toUpperCase();

  if (env.DIRECTOR_KEYS) {
    const allowed = env.DIRECTOR_KEYS.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    if (allowed.includes(key)) {
      return {
        valid:  true,
        record: {
          persona:   'director',
          agentName: 'Director',
          dealer:    'Community Auto Group',
          stores:    [],
          active:    true,
        },
      };
    }
  }

  if (!env.LEADPRO_LICENSES) return { valid: false, error: 'KV not bound' };

  const raw = await env.LEADPRO_LICENSES.get(key);
  if (!raw) return { valid: false, error: 'License not found' };

  let record;
  try { record = JSON.parse(raw); }
  catch { return { valid: false, error: 'Corrupt license record' }; }

  if (record.active === false) return { valid: false, error: 'License inactive' };
  if (record.expiresAt && record.expiresAt < Date.now()) {
    return { valid: false, error: 'License expired' };
  }
  return { valid: true, record };
}

async function callOpenAI({ spec, messages, maxTokens, authHeader, timeoutMs, cacheKey, reasoningEffort, contract }) {
  const _contract = normalizeContract(contract);   // (v7.58) unknown/absent => strict draft path
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();

  // (v7.41) GPT-5.6 EXPLICIT PROMPT CACHE BREAKPOINT.
  // GPT-5.6 changed caching semantics: it caches at BREAKPOINTS and, unlike earlier models,
  // does NOT fall back to the longest matching unmarked prefix. The default implicit
  // breakpoint sits on the LATEST user message — which for us is the ~8-9k-token per-lead
  // prompt — so the whole [system+user] had to match byte-for-byte to hit. That exactly
  // explains the bimodal data the v7.39 instrumentation captured: 91-99% cached on an
  // immediate identical repeat of the same lead, a hard 0% on every distinct lead, never
  // partial. I previously attributed that gap to cache RETENTION; that was wrong — it was
  // the missing breakpoint. Worse, on 5.6 cache WRITES bill at 1.25x the uncached rate, so
  // the implicit breakpoint was likely writing a ~13k-token prefix on most requests that
  // could never be read again — a real cost regression introduced by the Luna switch, and
  // invisible because cache_write_tokens was never logged.
  // Fix: mark the end of the system message as an explicit breakpoint (the system prompt is
  // ~4,449 tokens, comfortably over the 1,024-token minimum) and set mode:'explicit' so the
  // implicit breakpoint is disabled and we stop paying to write the volatile suffix.
  // GATING: prompt_cache_options / prompt_cache_breakpoint are REJECTED WITH 400 by older
  // models. The existing spec.gpt5 flag is TRUE for gpt-5.4-nano as well, so it is the wrong
  // gate — using it would 400 the fallback tier during exactly the incidents that need it.
  // Hence a separate per-tier cacheBreakpoints flag, set only on Luna.
  // (v7.78) "Luna" is now both Luna tiers: gpt-6-luna (primary) and gpt-5.6-luna (fallback).
  let _msgs = messages;
  let _bpApplied = false;
  // (v7.44) STATIC-HEAD BREAKPOINT — pairs with extension v9.7.521/518.
  // v7.41/42 placed the breakpoint at the END of the system message. Correct, but it cached a
  // SEPARATE prefix per persona/agent/store combination: live data showed sysChars varying
  // 19,629-22,010 across requests, only 35% of requests hitting warm (43 of 123), and ~80 cache
  // writes bought for ~43 reads — barely net-positive at GPT-5.6's 1.25x write rate.
  // The static head of buildSystemPrompt (~4,449 tokens) is byte-identical for every persona,
  // agent, store and day. That boundary existed in the extension only as a JS SOURCE COMMENT,
  // never delivered, so the Worker had nothing to split on. The extension now emits a sentinel
  // line there; splitting on it means EVERY request shares ONE cached prefix.
  const _LP_SENTINEL = '\u27E6LP_CACHE_BREAKPOINT\u27E7';
  // Strip the sentinel on tiers that do NOT take the splitting path. The extension emits it
  // unconditionally, so without this it would ride into the system prompt as literal junk on a
  // FALLBACK/EMERGENCY call — precisely the degraded path where the prompt most needs to be
  // clean. Older models also reject the breakpoint params, so they just need the marker gone.
  if (!spec.cacheBreakpoints && Array.isArray(messages) && messages[0] && messages[0].role === 'system'
      && typeof messages[0].content === 'string' && messages[0].content.indexOf(_LP_SENTINEL) > -1) {
    _msgs = [{ role: 'system', content: messages[0].content.split(_LP_SENTINEL).join('') }]
              .concat(messages.slice(1));
  }
  if (spec.cacheBreakpoints && Array.isArray(messages) && messages[0] && messages[0].role === 'system'
      && typeof messages[0].content === 'string') {
    const _sysRaw = messages[0].content;
    const _blocks = [];
    const _sIdx = _sysRaw.indexOf(_LP_SENTINEL);
    if (_sIdx > -1) {
      // Sentinel present: split at the static/variable boundary. The variable tail still carries
      // the regen constraint when present — it sits after the boundary either way, so the base
      // static head (and therefore the cached prefix) is identical for normal and regen calls.
      const _head = _sysRaw.slice(0, _sIdx);
      const _tail = _sysRaw.slice(_sIdx + _LP_SENTINEL.length);
      // Guard the 1,024-token minimum (~4 chars/token): below it the prefix is not cacheable at
      // all, so fall back to one block rather than emit a breakpoint the service will ignore.
      if (_head.length >= 4096) {
        _blocks.push({ type: 'text', text: _head, prompt_cache_breakpoint: { mode: 'explicit' } });
        _blocks.push({ type: 'text', text: _tail });
      } else {
        _blocks.push({ type: 'text', text: _head + _tail, prompt_cache_breakpoint: { mode: 'explicit' } });
      }
    }
    // No sentinel (older extension build): fall back to the v7.41/42 end-of-system behaviour, so
    // Worker and extension can deploy in either order without a broken window.
    else if (REGEN_CONSTRAINT_TEXT && _sysRaw.endsWith(REGEN_CONSTRAINT_TEXT)) {
      _blocks.push({ type: 'text', text: _sysRaw.slice(0, _sysRaw.length - REGEN_CONSTRAINT_TEXT.length),
                     prompt_cache_breakpoint: { mode: 'explicit' } });
      _blocks.push({ type: 'text', text: REGEN_CONSTRAINT_TEXT });
    } else {
      _blocks.push({ type: 'text', text: _sysRaw, prompt_cache_breakpoint: { mode: 'explicit' } });
    }
    _msgs = [{ role: 'system', content: _blocks }].concat(messages.slice(1));
    _bpApplied = true;
  }

  const payload = {
    model:                 spec.model,
    messages:              _msgs,
    max_completion_tokens: maxTokens,
    response_format:       { type: 'json_object' },
  };
  // (v7.42) Send mode:'explicit' ONLY when a breakpoint was actually attached. Per the docs,
  // "if the conversation contains no explicit breakpoints, the request does not use prompt
  // caching or incur cache-write charges" — so v7.41 set these two independently, and any
  // future change to the message shape (system not first, or content already an array) would
  // have silently turned caching OFF ENTIRELY for the primary tier. cached=0/written=0 looks
  // identical to a cold start, so nothing would have surfaced it. Fail loudly instead: keep
  // the default implicit behavior (still cached, just less efficiently) and log.
  if (_bpApplied) {
    payload.prompt_cache_options = { mode: 'explicit' };
  } else if (spec.cacheBreakpoints) {
    console.warn(`[CACHE] breakpoint NOT applied for ${spec.model} — unexpected message shape ` +
      `(role0=${messages && messages[0] ? messages[0].role : 'none'}, ` +
      `contentType=${messages && messages[0] ? typeof messages[0].content : 'none'}). ` +
      `Falling back to implicit caching; expect low cached_tokens and high cache_write_tokens.`);
  }


  if (spec.temperature !== null) payload.temperature = spec.temperature;

  if (spec.gpt5) {
    // (v7.61) Resolved against THIS tier, and any substitution is logged rather than silent.
    const _eff = resolveEffort(spec.model, reasoningEffort, spec.tier);
    if (_eff.effort) payload.reasoning_effort = _eff.effort;
    if (_eff.note) {
      console.log(`[EFFORT] ${spec.tier} ${spec.model}: requested "${reasoningEffort || '(none)'}" → `
        + `${_eff.effort || 'omitted'} — ${_eff.note}`);
    }
    payload.verbosity        = VERBOSITY;
  }

  if (cacheKey) {
    // prompt_cache_key is REQUIRED on 5.6+ for the reliable prefix matching, and is a useful
    // routing hint on every tier — always send it.
    payload.prompt_cache_key = cacheKey;
    // (v7.42) prompt_cache_retention is DEPRECATED on GPT-5.6 and later families, where
    // retention is governed by prompt_cache_options.ttl instead (default — and currently the
    // only supported value — '30m'). This is the SAME gating trap v7.41 documented, in the
    // opposite direction: v7.41 correctly kept 5.6-only fields away from older models, but
    // left this older-model field going unconditionally to Luna. At best it is ignored; if it
    // is rejected rather than ignored, the PRIMARY tier 400s on every single request.
    // Consequence worth knowing: primary-tier retention drops from 24h to "at least 30m", so
    // a cold cachedOfSys=0% after a quiet period is now expected, not a defect.
    // (v7.61) prompt_cache_retention is REPLACED by prompt_cache_options.ttl. v7.42 correctly kept
    // the deprecated field away from Luna, which left the PRIMARY tier with no retention hint at
    // all while the older tiers still got a deprecated one. Both now get the current field.
    // Luna already has prompt_cache_options set by the breakpoint path above, so the ttl is merged
    // into it rather than overwriting mode:'explicit'.
    // (v7.64) THE LIVE INCIDENT OF 8/23, AND IT WAS CAUSED BY THE LINE THAT USED TO BE HERE.
    // v7.61 set `payload.prompt_cache_options = { ttl: CACHE_TTL }` in this else-branch — which is
    // reached on exactly the tiers where cacheBreakpoints is FALSE, i.e. the two older models. The
    // gating comment ~90 lines above this one already said, in v7.41's own words, that
    // prompt_cache_options is "REJECTED WITH 400 by older models" and that is why the separate
    // cacheBreakpoints flag exists. The else-branch handed the field to precisely those models.
    //
    // WHAT IT COST: every request to the fallback AND emergency tiers returned
    //   status=400 "prompt_cache_options is not supported on this model"
    // so from the moment v7.61 deployed, LP HAD NO WORKING RECOVERY LADDER AT ALL. It was
    // invisible because the primary tier answers almost every request — the breakage only shows
    // when the primary fails, which is the one moment the ladder exists for. On 8/23 a regen at
    // reasoningEffort:'high' timed the primary out at 12000ms, both recovery tiers 400'd in under
    // 250ms each, and the agent got SAFE_FALLBACK after 12.5s. The regen escalation did not cause
    // this; it was the first thing that reliably failed the primary and so EXPOSED it.
    //
    // THE RULE, restored: prompt_cache_options belongs to the 5.6 family and is gated on
    // spec.cacheBreakpoints, the same flag that gates the breakpoint itself. Older tiers get the
    // field they actually accept — prompt_cache_retention — exactly as v7.42 had it.
    if (spec.cacheBreakpoints) {
      payload.prompt_cache_options = Object.assign({}, payload.prompt_cache_options || {}, { ttl: CACHE_TTL });
    } else {
      payload.prompt_cache_retention = CACHE_RETENTION_LEGACY;
    }
  }

  try {
    const res = await fetch(OPENAI_ENDPOINT, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': authHeader,
        'Accept':        'application/json',
      },
      body:   JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const status  = res.status;
      const errBody = await res.json().catch(() => null);
      const errMsg  = errBody?.error?.message || `HTTP ${status}`;
      // (v7.78) A MODEL-SPECIFIC 4xx IS NOT FATAL. `fatal` stops the whole cascade, which is right
      // for a bad API key (every tier shares it) and wrong for "this project cannot use this
      // model": OpenAI answers that with 404 model_not_found (or a 403 naming the model), and the
      // NEXT tier, a different model, would work. Until v7.78 every tier was a model the project
      // had been running; a brand-new primary is exactly when this happens. Without this, a
      // gpt-6-luna that is not yet enabled on the project would put SAFE_FALLBACK on EVERY
      // request, with 5.6 Luna never tried.
      const modelSpecific = errBody?.error?.code === 'model_not_found' || /\bmodel\b/i.test(errMsg);
      const fatal   = (status === 401 || status === 403 || status === 404) && !modelSpecific;
      // (v7.39) status surfaced so the failure log can distinguish a 429 rate-limit or a
      // provider 5xx from a plain timeout — today's all-three-tiers-failed-in-<250ms event
      // (2026-07-31 17:06 UTC) was undiagnosable because only tier+latency were recorded.
      return { ok: false, fatal, status, latency: Date.now() - t0, error: errMsg.slice(0, 140) };
    }

    const data         = await res.json();
    const choice       = data?.choices?.[0];
    const text         = choice?.message?.content || '';
    const openaiFin    = choice?.finish_reason || 'stop';
    const finishReason = FINISH_MAP[openaiFin] || 'STOP';

    // (v7.58) The 150-char floor is a DRAFT floor. It is right for a three-field draft and it is
    // wrong for every other shape — a correct 40-char fact answer is not an empty response.
    // Message prefix kept verbatim for the draft path so anything keyed on "Empty response"
    // still matches.
    if (_contract === RESPONSE_CONTRACT_DRAFT) {
      // (v7.88) the SMS rewrite answers one field; 150 is the floor for three
      // (v7.91) and a translation answers {"translation":"..."}; a translated text is short
      if (text.length < MIN_CONTENT_CHARS && !(_isRefineMessages(messages) && _refineReplyOk(text)) && !(_isTranslateMessages(messages) && _translateReplyOk(text)))
        return { ok: false, latency: Date.now() - t0, error: `Empty response (finish=${openaiFin})` };
    } else {
      const factFail = factContractFailure(text);
      if (factFail)
        return { ok: false, latency: Date.now() - t0, error: `Empty response (finish=${openaiFin}) [fact contract: ${factFail}]` };
    }

    if (finishReason === 'STOP' && !isLikelyJson(text))
      return { ok: false, latency: Date.now() - t0, error: 'Non-JSON content with STOP finish' };

    // (v7.39) TRUNCATION GUARD. isLikelyJson only inspects the FIRST character, so a response
    // cut off mid-object still starts with '{' and sailed through as ok:true — the malformed
    // JSON then failed to parse downstream instead of falling through to the next tier, which
    // is exactly the wrong place to discover it (the emergency tier has nothing behind it).
    // A truncated draft is unusable either way, so fail it here and let the cascade recover.
    // Verified parseable-ness rather than trusting finish_reason alone, since a model can also
    // return malformed JSON on a clean STOP.
    if (!isParseableJson(text)) {
      return {
        ok: false,
        latency: Date.now() - t0,
        error: `Unparseable JSON (finish=${openaiFin}${finishReason === 'MAX_TOKENS' ? ', truncated — token budget too low' : ''})`,
      };
    }

    // (v7.45) A field can be degenerate (e.g. "{") inside an otherwise well-formed envelope —
    // isParseableJson only verifies the envelope. Same treatment as the truncation guard
    // above: fail here so the existing cascade retries the next tier, and this tier's output
    // never reaches the edge cache.
    // (v7.47) Prefix kept verbatim — log parsing and alerting keyed on "Degenerate field
    // content" still matches — with the offending field and a hard-truncated sample appended.
    // (v7.58) hasDegenerateField judges sms/email/voicemail. A 'fact' response has none of those
    // fields, so on that contract it is not "clean" — it is INAPPLICABLE, and running it would be
    // asking a draft question about a non-draft. The fact floor above is that contract's guard.
    // (v7.73) Rescue first, judge second. The shape recorded below is taken BEFORE the repair so
    // the telemetry still describes what the model actually returned, not what we made of it.
    // `text` is a const, so the repaired output gets its OWN binding. Reassigning it threw
    // TypeError into the outer catch, which turned every rescued response into a generic tier
    // failure — all three tiers burned and the canned safe fallback served. Strictly worse than
    // not having the feature. Caught by degenerate-samples.test.js driving the real request path.
    let _repair = null, _outText = text;
    if (_contract === RESPONSE_CONTRACT_DRAFT && isLikelyJson(text) && hasDegenerateField(text)) {
      _repair = repairNestedEmail(text);
      if (_repair) _outText = _repair.text;
    }
    const degenerate = (_contract === RESPONSE_CONTRACT_DRAFT && isLikelyJson(_outText))
      ? hasDegenerateField(_outText) : null;
    if (degenerate) {
      return {
        ok: false,
        latency: Date.now() - t0,
        error: `Degenerate field content (finish=${openaiFin}) [${degenerate.field}: "${degenerate.sample}"]`,
        // (v7.72) The same facts, structured, so the call site can persist them without
        // re-parsing its own error string. The string above is unchanged — log parsing and
        // alerting keyed on "Degenerate field content" still match verbatim.
        degenerate: {
          field:  degenerate.field,
          sample: degenerate.sample,
          shape:  degenerate.shape || null,
          finish: openaiFin,
        },
      };
    }

    // (v7.79) A SUBJECT IN THE WRONG PLACE IS KEPT, NOT LOST. In the none-vs-low test, 7 of 33
    // gpt-6-luna drafts at 'none' and 2 of 33 at 'low' had no top-level "subject": the subject was the
    // email's first line ("Subject: ..." or "subject: ...") in 6 and 1, inside an email OBJECT in 0
    // and 1, and nowhere at all in 1 and 0. Neither is degenerate,
    // so nothing above touches it, and the extension strips any leading Subject: line from the body
    // and takes the subject ONLY from the top-level key — the model's subject was discarded and a
    // generic one built. Lifting it to the top-level key is all the extension needs. The email is
    // left exactly as returned.
    let _lift = null;
    if (_contract === RESPONSE_CONTRACT_DRAFT) {
      const _l = liftEmbeddedSubject(_outText);
      if (_l) { _outText = _l.text; _lift = _l.info; }
    }

    return {
      ok: true,
      text: _outText,
      subjectLifted: _lift,
      finishReason,
      // (v7.74) The RAW upstream finish reason, alongside the normalised one. The reject path
      // records openaiFin ('stop') and the repair path was recording finishReason ('STOP'), so one
      // value arrived in the export under two spellings and byFinish split it across two buckets.
      // Both paths now record the raw value; the tally lowercases as well, so rows already written
      // fold correctly instead of needing a backfill.
      finishRaw: openaiFin,
      repaired: _repair ? _repair.info : null,
      latency: Date.now() - t0,
      usage:   data.usage || null,
    };
  } catch (err) {
    const timedOut = err.name === 'AbortError';
    return {
      ok: false,
      latency: Date.now() - t0,
      error:   timedOut ? `Timeout ${timeoutMs}ms` : (err.message || 'fetch failed').slice(0, 140),
    };
  } finally {
    clearTimeout(timer);
  }
}

function wrapAsGemini({ text, finishReason, latency, usage }, model) {
  return {
    candidates: [{
      content:      { parts: [{ text }], role: 'model' },
      finishReason,
    }],
    usageMetadata: {
      promptTokenCount:     usage?.prompt_tokens     || 0,
      candidatesTokenCount: usage?.completion_tokens || 0,
      totalTokenCount:      usage?.total_tokens      || 0,
    },
    _model:   model,
    _latency: latency,
  };
}

// (v7.77) DURABLE PERFORMANCE COUNTERS. Worker console lines are not retained, which is why the M4
// cost question, the prefilter miss rate and the edge-cache hit rate were all unanswerable. One small
// row per generation under perf:<ts>:<requestId>, 14-day TTL -- one KEY per row, never a shared
// counter, because KV allows one write per key per second and a counter would drop increments under
// load. Written on ctx.waitUntil inside its own try, exactly like degen: rows: it must never slow or
// break a generation. Holds ids, sizes, timings, token counts and verdict flags -- never prompt text,
// customer data or draft content (v9.7.489). env.PERF_ROWS='off' stops the writes; 'draft' limits
// them to the draft contract (the fact probes are ~40% of calls).
function _writePerfRow(env, ctx, perf) {
  try {
    const mode = String((env && env.PERF_ROWS) || 'all').toLowerCase();
    if (mode === 'off') return;
    if (mode === 'draft' && perf.contract !== 'draft') return;
    if (!env.LEADPRO_LICENSES || !ctx || typeof ctx.waitUntil !== 'function') return;
    perf.ts = new Date().toISOString();
    const lk = perf._lk; delete perf._lk;   // (v7.83) the key is never written
    ctx.waitUntil((async () => {
      if (lk && !perf.agent) {
        try { const a = await validateLicenseRecord(lk, env); if (a.valid && a.record && a.record.agentName) perf.agent = String(a.record.agentName).slice(0, 60); } catch (e) {}
      }
      const _pfStr = JSON.stringify(perf);
      await env.LEADPRO_LICENSES.put(`perf:${perf.ts}:${perf.requestId}`, _pfStr, _kvRowOpts(_pfStr, perf, { expirationTtl: 60 * 60 * 24 * 14 }));   // (v7.93) L-10
    })().catch(() => {}));
  } catch (e) { /* telemetry must never break a generation */ }
}

// (v7.87) WHY A TIER FAILED, as one short word. Reads the status callOpenAI returns on a non-ok response and the error
// string it builds for everything else (timeout, empty, unparseable, degenerate, network). The reporter (v1.24) carries
// a copy for the FAIL log line; tests/worker-v787.test.js holds the two to the same answers.
function _lpFailKind(status, error) {
  const st = Number(status) || 0, e = String(error || '');
  if (st === 429) return 'rate_limit';
  if (st >= 500) return 'server_5xx';
  if (st === 400) return 'bad_request';
  if (st === 401 || st === 403 || st === 404) return 'auth_model';
  if (st) return 'http_other';
  if (/^Timeout\b/i.test(e)) return 'timeout';
  if (/Degenerate field/i.test(e)) return 'degenerate';
  if (/Empty response/i.test(e)) return 'empty';
  if (/truncated|token budget too low/i.test(e)) return 'truncated';
  if (/Unparseable JSON|Non-JSON/i.test(e)) return 'unparseable';
  if (!e.trim()) return 'unknown';   // a FAIL line with no status and no message
  return 'network';
}

// The row's shape, in one place. Field order is the row's order in KV.
function _newPerfState(extVer, responseContract, systemText, userText) {
  return {
    ts: null, requestId: null, extensionVersion: extVer || null, contract: normalizeContract(responseContract),
    tier: null, model: null, latency: null, total: null,
    sysChars: systemText.length, userChars: userText.length,
    promptTokens: null, cachedTokens: null, writtenTokens: null,
    edgeCache: null, classifier: null, prefilterWouldSkip: null, prefilterMiss: null,
    regenerated: false, regenRejected: false,
    effort: null, subjectLifted: false,   // (v7.79)
    // (v7.80) A FULL draft: the draft contract AND the cache sentinel, which only buildSystemPrompt
    // emits (the main draft and the voicemail button). The SMS refine pass and translation are also
    // 'draft' contract but carry their own short prompts; v7.79's tally counted them as drafts.
    fullDraft: normalizeContract(responseContract) === RESPONSE_CONTRACT_DRAFT
      && String(systemText || '').indexOf('\u27E6LP_CACHE_BREAKPOINT\u27E7') > -1,
    // (v7.81) The SMS refine pass, by the sentence its system prompt opens on.
    smsRefine: String(systemText || '').indexOf(SMS_REFINE_MARKER) > -1,
    agent: null,   // (v7.83) the license's agentName -- who sent it; never the key
  };
}
// An edge-cache HIT returns before the request id is minted, so its row gets its own.
function _perfEdgeHit(perf) {
  return Object.assign(perf, { requestId: crypto.randomUUID(), tier: 'edge', edgeCache: 'HIT', total: 0 });
}

// sysChars bands for the M4 comparison. Pre-M4 draft system prompts ran 20-25k characters; M4
// (v9.7.700) moved ~7.6k of standing rules above the cache breakpoint, putting them near 32.5k.
const PERF_M4_SYSCHARS = 30000;
function _perfTallies(rows) {
  const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const mean = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  const t = { calls: rows.length, byTier: {}, byContract: {}, edgeCache: { HIT: 0, MISS: 0, BYPASS: 0 },
    classifier: { ran: 0, skipped: 0, failed: 0 }, prefilter: { evaluated: 0, wouldSkip: 0, wouldSkipRate: null, miss: 0 },
    regenerated: 0, regenRejected: 0, tokensBySysCharsBand: {},
    // (v7.79) primary-tier drafts by the effort actually sent, so none-vs-low is visible on real traffic.
    // (v7.80) FULL drafts only. v7.79 counted every primary 'draft'-contract call, so its "low" bucket
    // was the SMS refine pass (a ~7.4k-char prompt, 700 tokens) set against full drafts under "none".
    // The other draft-contract calls are reported beside it, not mixed in.
    draftsByEffort: {}, otherDraftCallsByEffort: {}, subjectLifted: 0,
    // (v7.83) which build each rep is running: calls per version, and per rep per version. Rows written before
    // v7.83 have no agent and count under '(not recorded)'; a request with no license, under '(no license)'.
    byVersion: {}, byAgentVersion: {},
    // (v7.87) why tiers failed, from each row's fails[] (rows before v7.87 carry none)
    failKinds: {}, failKindsByTier: {} };
  const _byEff = {}, _otherEff = {};
  const bands = { preM4: { label: 'draft, sysChars < ' + PERF_M4_SYSCHARS, cached: [], uncached: [], written: [] },
                  postM4: { label: 'draft, sysChars >= ' + PERF_M4_SYSCHARS, cached: [], uncached: [], written: [] } };
  for (const r of rows) {
    t.byTier[r.tier || 'unknown'] = (t.byTier[r.tier || 'unknown'] || 0) + 1;
    t.byContract[r.contract || 'unknown'] = (t.byContract[r.contract || 'unknown'] || 0) + 1;
    if (r.edgeCache && t.edgeCache[r.edgeCache] !== undefined) t.edgeCache[r.edgeCache]++;
    if (r.classifier && t.classifier[r.classifier] !== undefined) t.classifier[r.classifier]++;
    if (typeof r.prefilterWouldSkip === 'boolean') { t.prefilter.evaluated++; if (r.prefilterWouldSkip) t.prefilter.wouldSkip++; }
    if (r.prefilterMiss === true) t.prefilter.miss++;
    if (r.regenerated) t.regenerated++;
    if (r.regenRejected) t.regenRejected++;
    if (r.subjectLifted) t.subjectLifted++;
    if (Array.isArray(r.fails)) for (const f of r.fails) {
      const k = (f && f.kind) || 'unknown', tr = (f && f.tier) || 'unknown';
      t.failKinds[k] = (t.failKinds[k] || 0) + 1;
      const bt = (t.failKindsByTier[tr] = t.failKindsByTier[tr] || {}); bt[k] = (bt[k] || 0) + 1;
    }
    { const v = r.extensionVersion || '(unstamped)';
      const who = r.agent || (Object.prototype.hasOwnProperty.call(r, 'agent') ? '(no license)' : '(not recorded)');
      t.byVersion[v] = (t.byVersion[v] || 0) + 1;
      const av = (t.byAgentVersion[who] = t.byAgentVersion[who] || {}); av[v] = (av[v] || 0) + 1; }
    if (r.contract === 'draft' && r.tier === 'primary' && r.effort && typeof r.latency === 'number') {
      // Rows written by v7.79 carry effort but no fullDraft flag. For those, the full draft prompt is
      // ~33k characters and the refine pass ~7.4k, so 15,000 separates them; every newer row says.
      const _full = typeof r.fullDraft === 'boolean' ? r.fullDraft : (typeof r.sysChars === 'number' && r.sysChars >= 15000);
      const _b = _full ? _byEff : _otherEff;
      (_b[r.effort] = _b[r.effort] || []).push(r.latency);
    }
    // Token bands: primary-tier DRAFTS only. Fact probes are small prompts on another cache key and
    // would sit in the pre-M4 band by size alone; a fallback tier is another model and another cache.
    if (r.contract === 'draft' && r.tier === 'primary' && typeof r.promptTokens === 'number' && typeof r.cachedTokens === 'number') {
      const b = (r.sysChars >= PERF_M4_SYSCHARS) ? bands.postM4 : bands.preM4;
      b.cached.push(r.cachedTokens); b.uncached.push(r.promptTokens - r.cachedTokens);
      if (typeof r.writtenTokens === 'number') b.written.push(r.writtenTokens);
    }
  }
  for (const e of Object.keys(_byEff)) t.draftsByEffort[e] = { calls: _byEff[e].length, latencyMedian: med(_byEff[e]) };
  for (const e of Object.keys(_otherEff)) t.otherDraftCallsByEffort[e] = { calls: _otherEff[e].length, latencyMedian: med(_otherEff[e]) };
  if (t.prefilter.evaluated) t.prefilter.wouldSkipRate = Math.round(1000 * t.prefilter.wouldSkip / t.prefilter.evaluated) / 10;
  for (const k of Object.keys(bands)) {
    const b = bands[k];
    t.tokensBySysCharsBand[k] = { label: b.label, calls: b.cached.length,
      cachedMedian: med(b.cached), cachedMean: mean(b.cached), uncachedMedian: med(b.uncached), uncachedMean: mean(b.uncached),
      cacheHits: b.cached.filter(x => x > 0).length, writtenMean: mean(b.written) };
  }
  return t;
}

function safeFallback(requestId, startTime, diag = {}) {
  const totalTime = Date.now() - startTime;
  const { lastError, lastTier, lastModel } = diag;
  const contract  = normalizeContract(diag.contract);
  const diagSuffix = lastError
    ? ` lastTier=${lastTier} lastModel=${lastModel} lastError="${lastError}"`
    : '';

  // (v7.58) SAFE_FALLBACK_TEXT IS A DRAFT ARTEFACT. It is a three-field customer message with
  // unfilled [Agent]/[Store] placeholders, and it exists so a draft request never returns
  // nothing. Handing it to a caller that asked a one-fact question is not a graceful
  // degradation — it is an answer to a different question, in a shape the caller will parse.
  // That is exactly what happened on 8/21: the comprehension observer parsed this JSON, found no
  // "kind" key, read kind:'none' off it, and persisted 17 fabricated agreements. A non-draft
  // contract gets an explicit failure with NO candidates array, so there is nothing to misread.
  if (contract !== RESPONSE_CONTRACT_DRAFT) {
    console.warn(`[${requestId}] TIERS EXHAUSTED (contract=${contract}, no safe fallback served)${diagSuffix}`);
    return corsResponse(JSON.stringify({
      error:      'All model tiers failed',
      _fallback:  true,
      _contract:  contract,
      _fallbackMs: totalTime,
      _requestId: requestId,
      _lastError: lastError || null,
      _lastTier:  lastTier  || null,
      _lastModel: lastModel || null,
    }), 200, { 'X-Request-ID': requestId, 'X-Fallback': 'none-served' });
  }

  console.warn(`[${requestId}] SAFE_FALLBACK after ${totalTime}ms${diagSuffix}`);

  return corsResponse(JSON.stringify({
    candidates: [{
      content:      { parts: [{ text: SAFE_FALLBACK_TEXT }], role: 'model' },
      finishReason: 'STOP',
      _fallback:    true,
      _fallbackMs:  totalTime,
      _requestId:   requestId,
      _lastError:   lastError || null,
      _lastTier:    lastTier  || null,
      _lastModel:   lastModel || null,
    }],
    usageMetadata: { promptTokenCount: 0, candidatesTokenCount: 0, totalTokenCount: 0 },
  }), 200, { 'X-Request-ID': requestId, 'X-Fallback': 'safe' });
}

// ---- (v7.96) Car Check usage ----
const CCU_COUNTS = ['o', 's', 'l', 'm', 'f'];                 // opens, searches, lookups, model taps, filter taps
const CCU_ANSWERS = ['available', 'unverified', 'pending', 'check', 'onorder', 'sold', 'transit', 'none'];
const CCU_STORES = ['all', '6189', '6190', '6191', '24399', '21135'];
const CCU_TTL = 400 * 24 * 3600;
function _ccuInt(v) { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, 500) : 0; }
function _ccuClean(b) {
  if (!b || typeof b !== 'object') return null;
  const did = String(b.did || '');
  if (!/^[a-z0-9]{8,24}$/.test(did)) return null;
  const out = { d: did, p: b.p === 'phone' ? 'phone' : 'computer', v: /^\d{1,2}\.\d{1,2}$/.test(String(b.v || '')) ? String(b.v) : '' };
  let any = 0;
  for (const c of CCU_COUNTS) { out[c] = _ccuInt(b[c]); any += out[c]; }
  out.a = {}; for (const k of CCU_ANSWERS) { const n = _ccuInt(b.a && b.a[k]); if (n) { out.a[k] = n; any += n; } }
  out.st = {}; for (const k of CCU_STORES) { const n = _ccuInt(b.st && b.st[k]); if (n) out.st[k] = n; }
  return any ? out : null;
}
function _ccuCentralHour(date) {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', hour12: false }).format(date)) % 24;
}
async function handleCcUsagePost(request, env) {
  if (!env.LEADPRO_REGISTRY) return corsResponse('{"error":"LEADPRO_REGISTRY KV not bound"}', 503);
  const text = await request.text();
  if (text.length > 2048) return corsResponse('{"error":"too large"}', 413);
  let b; try { b = JSON.parse(text); } catch { return corsResponse('{"error":"Invalid JSON"}', 400); }
  const row = _ccuClean(b);
  if (!row) return corsResponse('{"ok":true,"kept":false}');
  const now = new Date();
  row.h = _ccuCentralHour(now);
  const key = 'ccu:' + centralTodayStr() + ':' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 8);
  await env.LEADPRO_REGISTRY.put(key, '', { metadata: row, expirationTtl: CCU_TTL });
  return corsResponse('{"ok":true,"kept":true}');
}
function _ccuDays(n) {
  const out = [], today = centralTodayStr(), [y, m, d] = today.split('-').map(Number);
  for (let i = 0; i < n; i++) out.push(new Date(Date.UTC(y, m - 1, d - i, 12)).toISOString().slice(0, 10));
  return out;
}
function _ccuAdd(t, k, n) { t[k] = (t[k] || 0) + n; }
async function handleCcUsageReport(url, env) {
  if (!env.LEADPRO_REGISTRY) return corsResponse('{"error":"LEADPRO_REGISTRY KV not bound"}', 503);
  const n = Math.max(1, Math.min(90, parseInt(url.searchParams.get('days') || '30', 10) || 30));
  const days = _ccuDays(n);
  const per = [], tot = { devices: new Set(), sessions: 0, a: {}, st: {}, p: {}, h: {}, v: {} };
  CCU_COUNTS.forEach(c => { tot[c] = 0; });
  await Promise.all(days.map(async (day, i) => {
    const r = { day, devices: new Set(), sessions: 0 }; CCU_COUNTS.forEach(c => { r[c] = 0; });
    let cursor;
    do {
      const page = await env.LEADPRO_REGISTRY.list({ prefix: 'ccu:' + day + ':', limit: 1000, ...(cursor ? { cursor } : {}) });
      for (const k of page.keys) {
        const m = k.metadata; if (!m || !m.d) continue;
        r.sessions++; r.devices.add(m.d); tot.sessions++; tot.devices.add(m.d);
        for (const c of CCU_COUNTS) { r[c] += m[c] || 0; tot[c] += m[c] || 0; }
        for (const [a, v] of Object.entries(m.a || {})) _ccuAdd(tot.a, a, v);
        for (const [s, v] of Object.entries(m.st || {})) _ccuAdd(tot.st, s, v);
        _ccuAdd(tot.p, m.p || 'computer', 1);
        if (Number.isInteger(m.h)) _ccuAdd(tot.h, String(m.h), 1);
        if (m.v) _ccuAdd(tot.v, m.v, 1);
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    r.devices = r.devices.size; per[i] = r;
  }));
  tot.devices = tot.devices.size;
  return corsResponse(JSON.stringify({ ok: true, days: n, through: days[0], totals: tot, perDay: per.reverse() }));
}

function corsResponse(body, status = 200, extra) {
  return new Response(body, {
    status,
    headers: extra ? { ...CORS_HEADERS, ...extra } : CORS_HEADERS,
  });
}

function centralOffsetMinutes(date) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = {};
  for (const part of dtf.formatToParts(date)) p[part.type] = part.value;
  const hh = p.hour === '24' ? '00' : p.hour;
  const asWallUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +hh, +p.minute, +p.second);
  return Math.round((asWallUTC - date.getTime()) / 60000);
}

function centralTodayStr() {
  const now = new Date();
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
  });
  return dtf.format(now);
}

function centralDayUtcWindow(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const offMin = centralOffsetMinutes(probe);
  const startMs = Date.UTC(y, m - 1, d, 0, 0, 0) - offMin * 60000;
  const endMs   = startMs + 24 * 60 * 60 * 1000;
  const startPfx = new Date(startMs).toISOString().slice(0, 10);
  const endPfx   = new Date(endMs - 1).toISOString().slice(0, 10);
  const utcPrefixes = startPfx === endPfx ? [startPfx] : [startPfx, endPfx];
  return { startMs, endMs, utcPrefixes };
}

const VALUEFACT_DEALERS    = ['6189', '6190', '6191', '24399', '21135'];
const VALUEFACT_CATEGORIES = ['incentive', 'price_reduced', 'new_arrival'];
const VALUEFACT_MAX_PER_STORE = 6;
const VALUEFACT_MAX_LINE      = 120;

function parseCsvRows(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (ch === '\r') { /* skip CR */ }
      else field += ch;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

async function syncValueFacts(env) {
  const csvUrl = env.VALUEFACT_CSV_URL;
  if (!csvUrl) { console.log('[valuefact] no VALUEFACT_CSV_URL set — skip'); return; }
  if (!env.LEADPRO_REGISTRY) { console.log('[valuefact] LEADPRO_REGISTRY not bound — skip'); return; }

  let csv;
  try {
    const r = await fetch(csvUrl, { cf: { cacheTtl: 0 } });
    if (!r.ok) { console.log('[valuefact] CSV fetch ' + r.status + ' — keep last blobs'); return; }
    csv = await r.text();
  } catch (e) { console.log('[valuefact] CSV fetch error ' + e + ' — keep last blobs'); return; }

  const rows = parseCsvRows(csv);
  if (rows.length < 2) { console.log('[valuefact] empty/headers-only CSV — skip'); return; }

  const header = rows[0].map(h => h.trim().toLowerCase());
  const ci = {
    dealer:   header.indexOf('dealer_id'),
    category: header.indexOf('category'),
    line:     header.indexOf('line'),
    expires:  header.indexOf('expires'),
  };
  if (ci.dealer < 0 || ci.category < 0 || ci.line < 0 || ci.expires < 0) {
    console.log('[valuefact] header missing required columns — skip'); return;
  }

  const today = centralTodayStr();
  const stores = {};
  let kept = 0, skipped = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const dealer = (r[ci.dealer] || '').trim();
    const cat    = (r[ci.category] || '').trim().toLowerCase();
    let   line   = (r[ci.line] || '').replace(/[\r\n]+/g, ' ').trim();
    const exp    = (r[ci.expires] || '').trim();
    if (!VALUEFACT_DEALERS.includes(dealer))     { skipped++; continue; }
    if (!VALUEFACT_CATEGORIES.includes(cat))     { skipped++; continue; }
    if (!line)                                   { skipped++; continue; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(exp) || exp < today) { skipped++; continue; }
    if (line.length > VALUEFACT_MAX_LINE) line = line.slice(0, VALUEFACT_MAX_LINE).trim();
    if (!stores[dealer]) stores[dealer] = { incentive: [], price_reduced: [], new_arrival: [], expires: exp, _count: 0 };
    if (stores[dealer]._count >= VALUEFACT_MAX_PER_STORE) { skipped++; continue; }
    stores[dealer][cat].push(line);
    stores[dealer]._count++;
    if (exp > stores[dealer].expires) stores[dealer].expires = exp;
    kept++;
  }

  const writes = [];
  for (const dealer of Object.keys(stores)) {
    const s = stores[dealer];
    delete s._count;
    s.updated = today;
    try {
      const existingRaw = await env.LEADPRO_REGISTRY.get('valuefact:' + dealer);
      if (existingRaw) {
        const existing = JSON.parse(existingRaw);
        if (Array.isArray(existing.incentives) && existing.generated >= today) {
          console.log('[valuefact] skip ' + dealer + ' — same-day Data Tool upload present (generated ' + existing.generated + ')');
          continue;
        }
      }
    } catch (e) { /* unreadable existing blob — cron write proceeds */ }
    writes.push(env.LEADPRO_REGISTRY.put('valuefact:' + dealer, JSON.stringify(s)));
  }
  await Promise.all(writes);

  const noData = VALUEFACT_DEALERS.filter(d => !stores[d]);
  console.log('[valuefact] synced ' + Object.keys(stores).length + ' stores, ' + kept +
    ' lines, ' + skipped + ' skipped' + (noData.length ? ' | NO DATA THIS SYNC: ' + noData.join(',') : ''));
}

function clampInt(v, lo, hi, def) {
  const n = Number.isFinite(+v) ? Math.floor(+v) : def;
  return Math.max(lo, Math.min(hi, n));
}

function isLikelyJson(s) {
  const first = s.trimStart()[0];
  return first === '{' || first === '[';
}

// (v7.45) Field-level content check — see version header for the failure this catches
// (Adhhd Adjjdjd, 8/4: email field = "Subject: ...\n\n{" with finish=STOP). Distinct from
// isParseableJson: that verifies the ENVELOPE parses; this verifies a given field's VALUE
// inside an already-valid envelope isn't degenerate.
// (v7.46) NEAR-MISS on the v7.45 length threshold, live incident: [customer]/[rep]
// (Community Kia Baytown, 8/5) — email field = 'Subject: A quick note about your
// inquiry\n\n{"subject":"White Telluride Hybrid search"}'. Body is 43 chars, the "aborted
// nested-JSON, length<40" rule's whole reason to exist -- and it slipped through by 3
// characters because that rule was a length HEURISTIC standing in for the real question,
// which is structural: is this JSON, or is it prose? A body that starts with {/[ and is
// short was always a proxy for "the model tried to nest a JSON object here instead of
// writing prose" -- checking whether the ENTIRE body successfully parses as JSON tests that
// directly, with no length threshold to slip past. Kept the original bare-brace/punctuation-
// only check alongside it (still needed: JSON.parse('{') itself throws, so the new check
// alone would NOT have caught the original v7.45 case -- the two conditions cover different
// halves of the same failure family, short-aborted vs. complete-but-still-JSON).
// (v7.47) The email "Subject: ...\n\n" strip, factored out of isDegenerateFieldValue so the
// diagnostic sample in the failure line is taken from the SAME body the guard judged. Sampling
// the raw value instead would spend the whole 40-char budget on the subject line and render
// the v7.45 bare-brace and v7.46 complete-JSON cases indistinguishable in the log.
function degenerateFieldBody(raw, isEmail) {
  if (typeof raw !== 'string') return '';
  if (!isEmail) return raw;
  const m = raw.match(/^Subject:.*?\n\n([\s\S]*)$/i);
  return m ? m[1] : raw;
}

// (v7.47) Whitespace-collapsed, HARD-truncated sample of a rejected field value for the
// failure line. Truncation is not cosmetic: these logs are retained and reviewed, and a full
// draft body is customer content that does not belong in a Worker log. 40 chars distinguishes
// "" from "{" from '{"subject":"..."' — which is the entire diagnostic job here.
function degenerateFieldSample(raw, isEmail) {
  const flat = degenerateFieldBody(raw, isEmail).replace(/\s+/g, ' ').trim();
  return flat.length > DEGENERATE_SAMPLE_CHARS
    ? flat.slice(0, DEGENERATE_SAMPLE_CHARS) + '…'
    : flat;
}

function isDegenerateFieldValue(raw, isEmail) {
  if (typeof raw !== 'string') return true;

  const body = degenerateFieldBody(raw, isEmail);

  const trimmed = body.trim();
  if (trimmed.length === 0) return true;

  // Body is ONLY braces/brackets/quotes/colons/commas/whitespace — the exact "{" shape.
  if (/^[{}\[\]"'\s:,]+$/.test(trimmed)) return true;

  // Starts with { or [ and is short — an aborted nested-JSON attempt, not real prose.
  if (/^[{\[]/.test(trimmed) && trimmed.length < 40) return true;

  // The whole body IS valid, complete JSON — real prose email/sms bodies never are, at any
  // length, so this needs no size threshold. Catches the "{"subject":"..."}" shape whole.
  if (/^[{\[]/.test(trimmed)) {
    try { JSON.parse(trimmed); return true; } catch (e) { /* not JSON — fine, real prose can start with a brace-like char in rare cases */ }
  }

  const floor = isEmail ? MIN_FIELD_CHARS_EMAIL : MIN_FIELD_CHARS_SMS;
  if (trimmed.length < floor) return true;


  return false;
}

// Parses the (already envelope-valid) JSON and checks sms/email — and voicemail when the
// scenario includes it — for the degenerate shape above. Never throws; a parse failure here
// just means isParseableJson will catch it on its own pass, so this returns null (not
// degenerate) rather than duplicating that error.
// (v7.47) Returns null when clean, or { field, sample } naming the offending field, so the
// failure line can say WHICH field and WHAT it contained. Truthy/falsy either way, so the
// call site's condition is unchanged in shape.
// (v7.47) EMPTY IS NOT DEGENERATE. v7.45 exempted an empty voicemail but not an empty sms or
// email, and isDegenerateFieldValue treats empty as degenerate — so an SMS-opt-out lead, a DNE
// lead, or a lead with no email on file rejected the whole response at every tier, every time.
// All three fields are now judged only when they have content. The all-empty case below is the
// reason this is safe to do per-field.
// (v7.73) Does this field hold a JSON object rather than prose? Object only — an array is not an
// email envelope, and a bare string that merely starts with a brace is not either.
function isNestedEnvelope(raw) {
  const t = String(raw || '').trim();
  if (!t.startsWith('{')) return false;
  try {
    const o = JSON.parse(t);
    return !!o && typeof o === 'object' && !Array.isArray(o);
  } catch { return false; }
}

// (v7.73) UNWRAP A DOUBLE-ENCODED EMAIL RATHER THAN THROWING AWAY A GOOD ONE.
// MEASURED, NOT ASSUMED. The first afternoon of /degenerate rows (9/8, all gpt-5.6-luna,
// finish=stop, primary, attempt 0) showed FOUR of five rejections carrying 410-468 characters in
// the email field that parse as a complete JSON object with a subject inside — a finished email,
// wrapped one layer too deep. Three of those four ALSO filled the top-level subject correctly, so
// the model wrote the subject twice. Only the fifth (email = the 7-char string "subject") was a
// real abandonment. We were discarding a verified-good email and paying for a second model call.
//
// THE INNER BODY KEY IS NOT GUESSED. The stored samples truncate at 40 characters, so the inner
// key name was never visible and inventing one would be the fourth wrong fix in this area. This
// takes the longest string value that is not the subject, after preferring the conventional names
// when they are present — so it works whatever the model called it.
//
// STRICTLY A RESCUE. It runs only on text that is ABOUT to be rejected, it returns null unless it
// produces a body that passes the ordinary degenerate check on its own, and the caller keeps the
// original text when it returns null. It cannot turn a passing response into a failing one and it
// cannot admit a body the guard would otherwise refuse.
// (v7.79) See the call site. Returns null unless the draft has NO usable top-level subject AND the
// email carries one — as a leading "subject:" line (any case) or as the subject of an email object.
// Only the top-level key is added; nothing else in the draft changes.
function liftEmbeddedSubject(text) {
  let parsed;
  try {
    let t = String(text).trim();
    if (t.startsWith('```')) t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    parsed = JSON.parse(t);
  } catch { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  if (typeof parsed.subject === 'string' && parsed.subject.trim()) return null;
  let subject = '', from = '';
  if (typeof parsed.email === 'string') {
    const m = parsed.email.match(/^\s*subject[ \t]*:[ \t]*([^\n]+)/i);
    if (m && m[1].trim()) { subject = m[1].trim(); from = 'line'; }
  } else if (parsed.email && typeof parsed.email === 'object' && typeof parsed.email.subject === 'string' && parsed.email.subject.trim()) {
    subject = parsed.email.subject.trim(); from = 'object';
  }
  if (!subject) return null;
  subject = subject.slice(0, 200);
  return { text: JSON.stringify({ ...parsed, subject }), info: { from, chars: subject.length } };
}

function repairNestedEmail(text) {
  let parsed;
  try {
    let t = String(text).trim();
    if (t.startsWith('```')) t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    parsed = JSON.parse(t);
  } catch { return null; }
  if (!parsed || typeof parsed !== 'object' || typeof parsed.email !== 'string') return null;
  if (!isNestedEnvelope(parsed.email)) return null;

  let inner;
  try { inner = JSON.parse(parsed.email.trim()); } catch { return null; }

  const innerSubject = typeof inner.subject === 'string' ? inner.subject.trim() : '';
  let body = '';
  for (const k of ['body', 'email', 'text', 'message', 'content', 'html']) {
    if (typeof inner[k] === 'string' && inner[k].trim()) { body = inner[k].trim(); break; }
  }
  if (!body) {
    for (const [k, v] of Object.entries(inner)) {
      if (k === 'subject' || typeof v !== 'string') continue;
      if (v.trim().length > body.length) body = v.trim();
    }
  }
  if (!body) return null;

  // Rebuild the shape a clean generation produces, so a repaired draft is indistinguishable
  // downstream from one that never needed repairing.
  const rebuilt = innerSubject && !/^subject\s*:/i.test(body)
    ? 'Subject: ' + innerSubject + '\n\n' + body
    : body;
  if (isDegenerateFieldValue(rebuilt, true)) return null;   // no worse than what we rejected

  const out = { ...parsed, email: rebuilt };
  if (innerSubject && !(typeof parsed.subject === 'string' && parsed.subject.trim())) out.subject = innerSubject;

  return {
    text: JSON.stringify(out),
    info: {
      innerKeys:      Object.keys(inner).slice(0, 12).join(','),
      bodyChars:      body.length,
      subjectChars:   innerSubject.length,
      hadTopSubject:  typeof parsed.subject === 'string' && parsed.subject.trim() ? 1 : 0,
    },
  };
}

function hasDegenerateField(text) {
  let parsed;
  try {
    let t = text.trim();
    if (t.startsWith('```')) t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    parsed = JSON.parse(t);
  } catch { return null; }

  if (!parsed || typeof parsed !== 'object') return null;

  const fields = [
    ['sms',       parsed.sms,       false],
    ['email',     parsed.email,     true ],
    ['voicemail', parsed.voicemail, false],
  ];

  // (v7.72) THE SHAPE OF THE WHOLE ENVELOPE, NOT JUST THE OFFENDING FIELD. The failure line has
  // named the bad field since v7.47, and after ten days of that the question it cannot answer is
  // the one that matters: when `email` came back as the word "subject", WAS THERE A REAL SUBJECT
  // IN THE SUBJECT FIELD? If yes, the model collapsed two fields into one; if no, it abandoned the
  // envelope entirely. Those are different defects with different fixes, and nothing recorded so
  // far distinguishes them.
  // LENGTHS, NEVER CONTENT — the v9.7.489 posture, same as sysChars/userChars. -1 means the key was
  // absent or not a string, which is itself a distinct finding and must not read as 0 (empty).
  // `keys` is the envelope's own top-level key names: if the model returned {subject, body} instead
  // of our contract, the key names say so and they carry no customer data.
  const _dlen  = (v) => (typeof v === 'string' ? v.length : -1);
  const shape = {
    sms:       _dlen(parsed.sms),
    email:     _dlen(parsed.email),
    subject:   _dlen(parsed.subject),
    voicemail: _dlen(parsed.voicemail),
    emailBody: typeof parsed.email === 'string'
                 ? degenerateFieldBody(parsed.email, true).trim().length : -1,
    keys:      Object.keys(parsed).slice(0, 12).join(','),
    // (v7.73) THE DISCRIMINATOR THE v7.72 TALLY GOT WRONG. That build split the day on "was there
    // a top-level subject", and one afternoon of real rows showed that is the wrong axis: the
    // 9/8 16:35 row was a double-encoded email WITHOUT a top-level subject, and the 13:15 row was
    // a genuine abandonment WITH one. The question that actually separates them is whether the
    // email field is itself a JSON envelope.
    emailIsJson: typeof parsed.email === 'string' && isNestedEnvelope(parsed.email) ? 1 : 0,
  };

  const emptyNames = [];
  let present = 0;

  for (const [name, raw, isEmail] of fields) {
    if (typeof raw !== 'string') continue;
    present++;
    if (raw.trim().length === 0) { emptyNames.push(name); continue; }
    if (isDegenerateFieldValue(raw, isEmail))
      return { field: name, sample: degenerateFieldSample(raw, isEmail), shape };
  }

  // (v7.47) W2 (v7.30) all-fields-empty reasoning-burn shape. Exempting empty fields
  // INDIVIDUALLY must not add up to accepting a wholly empty response. MIN_CONTENT_CHARS (150)
  // catches the canonical 36-char version upstream and fires first, but it is a total-LENGTH
  // check — an all-empty response padded past 150 by any other key slips it. Verified: that
  // padded shape was rejected before this version and stays rejected because of this check.
  if (present > 0 && emptyNames.length === present)
    return { field: 'all-empty', sample: emptyNames.join(','), shape };

  return null;
}

// (v7.39) Full parse check, used to reject truncated/malformed drafts at the tier that
// produced them rather than letting them fail downstream. Tolerates ```json fences, which
// models occasionally emit around an otherwise-valid object.
// (v7.88) Is this the SMS rewrite pass (its system prompt carries SMS_REFINE_MARKER), and is its reply a real text?
function _isRefineMessages(messages) {
  try {
    const m0 = Array.isArray(messages) && messages[0];
    return !!(m0 && m0.role === 'system' && typeof m0.content === 'string' && m0.content.indexOf(SMS_REFINE_MARKER) > -1);
  } catch (e) { return false; }
}
function _refineReplyOk(text) {
  try {
    let t = String(text || '').trim();
    if (t.startsWith('```')) t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    const o = JSON.parse(t);
    return !!(o && typeof o === 'object' && !Array.isArray(o) && typeof o.sms === 'string' && o.sms.trim().length >= REFINE_MIN_SMS_CHARS);
  } catch (e) { return false; }
}

// (v7.91) Is this the extension's translate call, and is its reply a translation?
function _isTranslateMessages(messages) {
  try {
    const m0 = Array.isArray(messages) && messages[0];
    return !!(m0 && m0.role === 'system' && typeof m0.content === 'string' && m0.content.indexOf(TRANSLATE_MARKER) > -1);
  } catch (e) { return false; }
}
function _translateReplyOk(text) {
  try {
    let t = String(text || '').trim();
    if (t.startsWith('```')) t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    const o = JSON.parse(t);
    return !!(o && typeof o === 'object' && !Array.isArray(o) && typeof o.translation === 'string' && o.translation.trim().length >= 5);
  } catch (e) { return false; }
}

function isParseableJson(s) {
  if (!s || typeof s !== 'string') return false;
  let t = s.trim();
  if (t.startsWith('```')) t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  if (!isLikelyJson(t)) return false;
  try { JSON.parse(t); return true; } catch { return false; }
}

async function edgeCacheKey(systemText, userText) {
  const today = centralTodayStr();
  const data = TEXT_ENCODER.encode(today + '\n' + systemText + '\n---SEP---\n' + userText);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0')).join('');
  return new Request(`https://edge-cache.leadpro.internal/key/${hashHex}`);
}

function promptCacheKey(systemPrompt) {
  if (!systemPrompt || typeof systemPrompt !== 'string') {
    return `${CACHE_KEY_PREFIX}_default`;
  }
  // (v7.39 REVERTED — see below) This intentionally hashes only the FIRST 200 CHARS.
  // I briefly changed it to hash the full system prompt on the theory that distinct personas
  // deserved distinct keys, and "verified" it by showing three personas collapsed onto one
  // identical key under the old code. That collapse is the DESIGN, not a defect, and the
  // change was a regression — caught before deploy by measuring the actual prompt layout.
  // prompt_cache_key is a ROUTING hint: it steers requests to the same backend so a shared
  // prefix stays warm there. What all requests share is buildSystemPrompt's ~4,449-token
  // static head, which is byte-identical for every persona, agent, store and day (the
  // extension marks the divergence point explicitly: "VARIABLE SUFFIX (changes per
  // persona/agent/store — cache boundary here)"). Hashing only the first 200 chars lands
  // wholly inside that static head, so EVERY request produces the same key and routes
  // together — exactly what you want for a universally-shared prefix. Hashing the full
  // prompt instead makes the key vary by persona/agent/store, scattering requests across
  // backends and making the shared head COLD more often. Coarse is correct here.
  let hash = 5381;
  const sample = systemPrompt.slice(0, 200);
  for (let i = 0; i < sample.length; i++) {
    hash = ((hash << 5) + hash + sample.charCodeAt(i)) | 0;
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `${CACHE_KEY_PREFIX}_${hex}`;
}

function logCacheHit(requestId, label, usage, systemText, userText, cacheKey) {
  if (!usage || typeof usage !== 'object') return;
  const total  = usage.prompt_tokens || 0;
  const cached = usage.prompt_tokens_details?.cached_tokens || 0;
  // (v7.41) cache_write_tokens bills at 1.25x uncached on GPT-5.6+. Logged so writes can be
  // weighed against subsequent reads — a high write count with a low read count means the
  // breakpoint is in the wrong place and we are paying a premium for nothing.
  const written = usage.prompt_tokens_details?.cache_write_tokens || 0;
  if (total <= 0) return;
  const pct = ((cached / total) * 100).toFixed(1);
  // (v7.39) SPLIT INSTRUMENTATION. The bare cached/total line could not answer the question
  // that actually matters: is the shared prefix being cached and simply not RETAINED, or is
  // the cacheable region smaller than believed? Both look like a low percentage. The system
  // prompt's static head was measured at ~4,449 tokens by reading the extension source, which
  // predicts a per-request ceiling of sysTokens/total (~34% on a typical lead) and predicts
  // that on a warm hit `cached` should land at or just under sysTokEst. Logging the split
  // turns both into observations instead of inferences:
  //   ceiling%    — the maximum this request could ever cache, given its own system/user ratio
  //   cachedOfSys — what fraction of the system prompt actually came back cached. ~100% means
  //                 the prefix works and any low overall % is just the user prompt dominating
  //                 (expected, not fixable). Persistently ~0% with a stable cacheKey means a
  //                 RETENTION problem (TTL/backend affinity), which is a different fix.
  //   cacheKey    — the routing hint actually used, so misses can be correlated to whether
  //                 requests are landing on the same backend at all.
  // Token estimates are prorated from character share rather than re-tokenized: exact enough
  // to answer the boundary question, and cheaper than pulling in a tokenizer for a log line.
  let split = '';
  if (typeof systemText === 'string' && typeof userText === 'string') {
    const sysChars = systemText.length;
    const usrChars = userText.length;
    const allChars = sysChars + usrChars;
    if (allChars > 0) {
      const sysShare   = sysChars / allChars;
      const sysTokEst  = Math.round(total * sysShare);
      const ceilingPct = (sysShare * 100).toFixed(1);
      const cachedOfSys = sysTokEst > 0 ? ((cached / sysTokEst) * 100).toFixed(0) : '0';
      split = ` | sysChars=${sysChars} userChars=${usrChars} sysTokEst=${sysTokEst}`
            + ` ceiling=${ceilingPct}% cachedOfSys=${cachedOfSys}%`;
      // cachedOfSys can legitimately exceed 100%: on an IDENTICAL repeat request the cached
      // prefix runs past the system prompt into the user message. That is a distinct and
      // useful state (observed live 7/31 21:48 — 0/9733 then 9730/9733 twenty-eight seconds
      // later on the same lead), so label it rather than leaving a >100% figure that reads
      // like an arithmetic bug.
      if (cached > sysTokEst * 1.1) split += ' [FULL-PREFIX: cache extended past system into user prompt — identical repeat]';
    }
  }
  if (cacheKey) split += ` key=${cacheKey}`;
  console.log(`[${requestId}] CACHE ${label} cached=${cached}/${total} (${pct}%) written=${written}${split}`);
}

// (v7.93) PF-2 step 2: a short version for a response body -- FNV-1a over the string, with its length. Same body, same version.
function _lpBodyVersion(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0') + '-' + str.length.toString(36);
}
function _lpVersionedResponse(bodyStr, since) {
  const v = _lpBodyVersion(bodyStr);
  if (since && since === v) return corsResponse(JSON.stringify({ ok: true, unchanged: true, version: v }), 200);
  return corsResponse(bodyStr.replace(/^\{/, '{"version":' + JSON.stringify(v) + ','), 200);
}
// (v7.93) L-10: a row small enough to ride as its key's KV metadata (the limit is 1,024 bytes); list() then returns it with no get.
const KV_ROW_META_MAX = 1000;
function _kvRowOpts(str, row, opts) {
  try { if (TEXT_ENCODER.encode(str).length <= KV_ROW_META_MAX) return Object.assign({}, opts, { metadata: row }); } catch (e) {}
  return opts;
}
async function _kvPageRows(kv, page) {
  return Promise.all(page.keys.map(async (k) => {
    if (k && k.metadata && typeof k.metadata === 'object' && k.metadata.ts) return k.metadata;
    const val = await kv.get(k.name);
    if (!val) return null;
    try { return JSON.parse(val); } catch { return null; }
  }));
}
function scanPhoneOnFile(userText) {
  if (!userText || typeof userText !== 'string') return false;
  const m = PHONE_ON_FILE_RE.exec(userText);
  if (!m) return false;
  const valuePart = m[1] || '';
  let digits = 0;
  for (let i = 0; i < valuePart.length; i++) {
    const c = valuePart.charCodeAt(i);
    if (c >= 48 && c <= 57 && ++digits >= 7) return true;
  }
  return false;
}

function safeJsonParse(text) {
  try { return JSON.parse(text); }
  catch { return null; }
}

// ── (v7.75) THE REGEN IS A REPAIR, AND A REPAIR THAT MAKES IT WORSE IS NOT ACCEPTED ──────────
// LIVE, 9/11, request 7e0d2e6b (a customer, Audi Lafayette, lead via OEM website, agent [rep]
// ). The trace reads, in order:
//
//   PRIMARY OK  gpt-5.6-luna 4641ms finish=STOP
//   CLASSIFY    sms=NO email=YES phoneOnFile=true
//   REGEN       triggered (email flagged)
//   REGEN OK    gpt-5.6-luna 4526ms
//   FINAL       regenerated=true flagged=true classifyFailed=false
//
// The EMAIL asked for a phone number we already have, which is exactly what the regen exists to
// strip, and the revision prompt says so in as many words: "remove ONLY the phone-number request
// and keep every other field, sentence, and status fact identical". The model returned a gutted
// draft instead. What reached the agent was an SMS consisting of the customer's first name and the
// signature, and a one-sentence email.
//
// THE CLASSIFY LINE IS THE PROOF THE REGEN CAUSED IT. It reads sms=NO, so the text draft was not
// degenerate when the primary returned. It was degenerate after. The regen destroyed a field it
// was explicitly told not to touch, and the worker took it, because the only test was
// regenResult.ok -- which says the HTTP call succeeded and nothing whatever about the content.
//
// So the safety net could replace a good draft with a worse one and report success. This guard
// makes the replacement conditional on the regen still being plausibly the same message.
//
// WHY THESE TESTS AND NOT A CLASSIFIER. A second model call costs latency on the path that has
// already spent two, and the failure is a SHAPE, not a judgement: the fields are there and they
// are empty. Length against the draft we are replacing answers it without another round trip.
//
// THE TOLERANCES ARE ASYMMETRIC ON PURPOSE. A field the classifier flagged is expected to lose a
// sentence, so it may lose more. A field that was NOT flagged was supposed to come back identical,
// so a large loss there is prima facie evidence the model rewrote what it was told to preserve.
// The absolute floor catches the name-plus-signature shape, which is short whatever the primary
// was. On the incident the text went to 39 characters and the email kept roughly a seventh of its
// length; both tests catch both fields independently.
//
// FAILS TOWARD THE PRIMARY. If the regen cannot be parsed or compared, the primary is kept -- it
// may still carry the phone ask, which is a small defect, where an empty draft is a total one. The
// one case that returns ok without checking is a primary that does not parse, because then there
// is no baseline and rejecting would throw away the only repair available.
const REGEN_MIN_CHARS        = 60;   // below this a field is a greeting and a signature
const REGEN_KEEP_FLAGGED     = 0.40; // a flagged field may lose the phone sentence
const REGEN_KEEP_UNFLAGGED   = 0.60; // an unflagged field was supposed to be untouched
const REGEN_GUARD_FIELDS     = ['sms', 'email', 'voicemail'];
const REGEN_PRESENCE_FIELDS  = ['sms', 'email', 'voicemail', 'subject'];

function regenGuard(primaryText, regenText, flags) {
  const b = safeJsonParse(regenText);
  if (!b) return { ok: false, why: 'regen did not parse as JSON' };
  const a = safeJsonParse(primaryText);
  if (!a) return { ok: true, why: 'primary did not parse — no baseline to compare against' };

  const str = (o, f) => (o && typeof o[f] === 'string') ? o[f].trim() : '';

  // (1) A field that carried something must still carry something. subject is included here and
  // nowhere below: it is short by nature, so a length ratio on it would be noise.
  for (const f of REGEN_PRESENCE_FIELDS) {
    if (str(a, f) && !str(b, f)) return { ok: false, why: f + ' came back empty' };
  }

  // (2) A substantive field must still be substantive, and must not have lost most of itself.
  for (const f of REGEN_GUARD_FIELDS) {
    const before = str(a, f), after = str(b, f);
    if (before.length <= 20) continue;           // the classifier ignores these; so does this
    if (after.length < REGEN_MIN_CHARS) {
      return { ok: false, why: f + ' collapsed to ' + after.length + ' chars (floor ' + REGEN_MIN_CHARS + ')' };
    }
    const floor = (flags && flags[f]) ? REGEN_KEEP_FLAGGED : REGEN_KEEP_UNFLAGGED;
    if (after.length < before.length * floor) {
      const lost = Math.round(100 - (after.length / before.length) * 100);
      return {
        ok: false,
        why: f + ' lost ' + lost + '% of its length (' + before.length + ' -> ' + after.length
           + ', ' + (flags && flags[f] ? 'flagged' : 'unflagged') + ' floor '
           + Math.round(floor * 100) + '%)',
      };
    }
  }
  return { ok: true, why: '' };
}

async function classifyPhoneAsk(messageText, authHeader) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLASSIFIER_TIMEOUT_MS);

  const classifierPrompt = CLASSIFIER_PROMPT_PREFIX + messageText + CLASSIFIER_PROMPT_SUFFIX;

  try {
    const res = await fetch(OPENAI_ENDPOINT, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': authHeader,
        'Accept':        'application/json',
      },
      body: JSON.stringify({
        model: CLASSIFIER_MODEL,
        messages: [{ role: 'user', content: classifierPrompt }],
        max_completion_tokens: CLASSIFIER_MAX_TOKENS,
        reasoning_effort:      CLASSIFIER_EFFORT,   // (v7.94) replaces temperature 0; see CLASSIFIER_MODEL
        // (v7.42) Both fields below are INERT here and are kept only for the day this prompt
        // grows. CLASSIFIER_PROMPT_PREFIX is ~406 chars (~100 tokens), far below the
        // 1,024-token minimum cacheable prefix, so nothing is ever cached on this call — and
        // the variable messageText sits BEFORE the suffix, so there is no stable prefix to
        // cache regardless. Documented rather than deleted so nobody later reads these and
        // assumes classifier caching is doing work. (gpt-4.1-nano is pre-5.6, so
        // prompt_cache_retention is still the correct field for this tier.)
        prompt_cache_key:       `${CACHE_KEY_PREFIX}_classifier`,
        // (v7.64) REVERTED from v7.61's prompt_cache_options. The comment directly above this
        // already said gpt-4.1-nano is pre-5.6 and prompt_cache_retention is the correct field for
        // this tier — and v7.61 contradicted it two lines later. This call 400'd on every request
        // and the failure was SILENT: the classifier's error path is `if (!res.ok) return false`,
        // so a 400 is indistinguishable from a genuine negative classification.
        prompt_cache_retention: CACHE_RETENTION_LEGACY,
      }),
      signal: controller.signal,
    });

    // (v7.77) { state: 'yes' | 'no' | 'failed' }, with the HTTP status or the error on a failure.
    // A failure used to return false -- indistinguishable from a real "no". See the CLASSIFY FAILED line.
    if (!res.ok) return { state: 'failed', status: res.status };
    const data = await res.json();
    const answer = (data?.choices?.[0]?.message?.content || '').trim().toUpperCase();
    return { state: answer.startsWith('YES') ? 'yes' : 'no' };
  } catch (e) {
    return { state: 'failed', error: String((e && (e.name === 'AbortError' ? 'timeout' : e.message)) || 'unknown').slice(0, 60) };
  } finally {
    clearTimeout(timer);
  }
}