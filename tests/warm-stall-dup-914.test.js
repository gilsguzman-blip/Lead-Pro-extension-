#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('warm-stall-dup-914.test.js');
// (v9.7.914) TWO FROM THE 12/9 EXPORT.
//  (1) GIVE, WARMLY, THEN ASK. On 12/9 one agent pressed Expand on 19 stalled follow-ups and sent 17: the drafts were a bare check-in
//      ("Is the K5 still on your list?", "... A yes or no is fine."). Owner: "19 expands is way more than a pattern. Let's go ahead and
//      expand and warm up the follow up logic she was changing manually." Expand's own recipe is now the stalled block's default, and
//      it is pushed with the rules the text rewrite carries (refine-prohibitions.test.js executes the ladder and counts it).
//  (2) A NAME SAID TWICE: "the 2026 Honda Civic Type R TYPE R is here in Championship White". Owner: "Fix it."
// Executes _lpDedupeRuns, _lpDupNameGuard, _lpHouseGuard and populateFromData; reads the stalled block by source. Placeholder data only.
//
// Usage: node tests/warm-stall-dup-914.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: warm-stall-dup-914.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (nm) => { const x = run('typeof ' + nm + ' === "function" ? ' + nm + ' : null'); if (!x) throw new Error(nm + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log; sb.console.log = () => {}; try { return g(); } finally { sb.console.log = ol; } };

  console.log(' 1. the stalled block gives, warmly, before it asks -- and the rewrite is held to it:');
  const a = src.indexOf("    lines.push('STALLED LEAD RE-ENGAGEMENT -- ' + stalledPhase);"), b = src.indexOf("window._lpActiveProhibitions = _stalledProhibitions.slice();", a);
  const blk = a >= 0 && b > a ? src.slice(a, b) : '';
  // (v9.7.915) one wording for both stalled paths: the ladder pushes LP_GIVE_WARMLY_RULE by name
  const gw0 = src.indexOf('var LP_GIVE_WARMLY_RULE = '), rule = gw0 >= 0 ? src.slice(gw0, src.indexOf("';\n", src.indexOf('what we keep ready for them.', gw0)) + 3) : '';
  check('"GIVE, WARMLY, THEN ASK" is in the stalled block, pushed with the rules the rewrite carries', () =>
    /_pushProhibition\('GIVE, WARMLY, THEN ASK: open with what you can do for them or a concrete next step, said warmly/.test(blk) || (/_pushProhibition\(LP_GIVE_WARMLY_RULE\)/.test(blk) && /'GIVE, WARMLY, THEN ASK: open with what you can do for them or a concrete next step, said warmly/.test(rule)), true);
  const txt = blk + '\n' + rule;
  check('...never a bare question or only a question; one specific useful thing; a step-back warm and varied; no length set', () =>
    [/Never open with a bare question, and never send only a question/.test(txt), /the options you can line up, what you can check or send, what stays /.test(txt),
     /the door stays open, the timing is theirs, thanks for considering us/.test(txt), /never a one-line check-in/.test(txt), /\b(?:short|sentences? max|\d+ sentences)\b/i.test(rule || (blk.match(/GIVE, WARMLY[\s\S]*?\);/) || [''])[0])],
    [true, true, true, true, false]);

  console.log(' 2. a name said twice is said once:');
  check('the lead\'s vehicle: "2026 Honda Civic Type R TYPE R" -> "2026 Honda Civic Type R" (and "Sportage X-Line X-Line")', () =>
    [fn('_lpDedupeRuns')('2026 Honda Civic Type R TYPE R', false), fn('_lpDedupeRuns')('2027 Kia Sportage X-Line X-Line', false), fn('_lpDedupeRuns')('2026 Toyota 4Runner SR5', false)],
    ['2026 Honda Civic Type R', '2027 Kia Sportage X-Line', '2026 Toyota 4Runner SR5']);
  check('populateFromData reads the lead with the name said once', () => quiet(() => { const d = { name: 'Test Buyer', vehicle: '2026 Honda Civic Type R TYPE R', dealerId: '6191', history: '', conversationBrief: '', context: '' };
    run('activeFlags = new Set(); leadContext = "";'); try { sb.populateFromData(d); } catch (e) {} return d.vehicle; }), '2026 Honda Civic Type R');
  check('the draft (every format, through _lpHouseGuard): "...Type R TYPE R is here..." -> "...Type R is here..."', () => quiet(() => {
    sb.__L = { vehicle: '2026 Honda Civic Type R', lastInboundMsg: '', history: '', dealerId: '6191' }; run('lastScrapedData = globalThis.__L');
    return run('_lpHouseGuard')('Test, the 2026 Honda Civic Type R TYPE R is here in Championship White. Would 2 PM work?\nAgentname', 'sms'); }),
    'Test, the 2026 Honda Civic Type R is here in Championship White. Would 2 PM work?\nAgentname');
  check('control: lowercase repeats ("very very") and phone digits are left alone', () =>
    [quiet(() => fn('_lpDupNameGuard')('Test, that was very very kind of you.', 'sms')), quiet(() => fn('_lpDupNameGuard')('Call 555-010-0100 0100 today', 'sms'))],
    ['Test, that was very very kind of you.', 'Call 555-010-0100 0100 today']);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
