#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('strategy-narration-909.test.js');
// (v9.7.909) NARRATING OUR OWN APPROACH. Audi Lafayette lead 2102723999 (12/5): the email said "We've been trying to reach you, and I
// wanted to offer something useful without steering you toward a visit." -- the VISIT DECISION line ("no visit ask ... offer
// something useful") read back to the customer. Owner, 12/5: "yes add the narration guard to the next build".
// A trailing clause that describes how we are handling them comes off its sentence; a sentence that is only that goes (the
// v9.7.864 narration remover, now with LP_STRATEGY_NARRATE_RX); the prompt rules name it. Executes _lpHouseGuard. Placeholder data only.
//
// Usage: node tests/strategy-narration-909.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: strategy-narration-909.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const EMAIL = 'Subject: Vehicle history report for the Q3\n\nTest,\n\nI can send you the vehicle history report for the 2021 Audi Q3 S line Premium to review as you compare options online. We’ve been trying to reach you, and I wanted to offer something useful without steering you toward a visit.\n\nWould you like me to send the report?\n\nAgent Name\nAudi Concierge\nAudi Lafayette';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  run('lastScrapedData = { vehicle: "2021 Audi Q3 S line Premium", lastInboundMsg: "", history: "", dealerId: "21135", stockNum: "TEST001A" }');
  const g = (t, ch) => { const ol = sb.console.log; sb.console.log = () => {}; try { return run('_lpHouseGuard')(t, ch || 'sms'); } finally { sb.console.log = ol; } };

  console.log(' 1. lead 2102723999: our approach is never said to the customer:');
  check('the shipped email -> "We\'ve been trying to reach you." stays; "and I wanted to offer something useful without steering you toward a visit" goes', () => g(EMAIL, 'email'),
    'Subject: Vehicle history report for the Q3\n\nTest,\n\nI can send you the vehicle history report for the 2021 Audi Q3 S line Premium to review as you compare options online. We’ve been trying to reach you.\n\nWould you like me to send the report?\n\nAgent Name\nAudi Concierge\nAudi Lafayette');
  check('a trailing "rather than asking you to come in for a visit" comes off; the offer before it stays', () =>
    g('Test, I can send the history report rather than asking you to come in for a visit. Would that help?\nAgent'), 'Test, I can send the history report. Would that help?\nAgent');
  check('a sentence that is only our approach goes; the name opens the next sentence', () =>
    g('Test, I wanted to offer something useful without steering you toward a visit. Would the history report help?\nAgent'), 'Test, would the history report help?\nAgent');
  check('the main prompt rule names it (the rewrite\'s output passes the same guard, and its prompt stays inside the sms-refine size bound)', () =>
    /Never describe how you are handling them, either -- no "without steering you toward a visit"/.test(src), true);
  check('control: "there is no pressure at all" and "we have been trying to reach you" (v9.7.816) stay', () =>
    [g('Test, the Q3 is here, and there is no pressure at all. Would 2 PM work?\nAgent'), g('Test, we have been trying to reach you about the Q3. Would 2 PM work?\nAgent')],
    ['Test, the Q3 is here, and there is no pressure at all. Would 2 PM work?\nAgent', 'Test, we have been trying to reach you about the Q3. Would 2 PM work?\nAgent']);
  check('control: a message that is nothing but the narration is left as it was (never a greeting and a signature alone)', () =>
    g('Test, I wanted to offer something useful without steering you toward a visit.\nAgent'), 'Test, I wanted to offer something useful without steering you toward a visit.\nAgent');
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
