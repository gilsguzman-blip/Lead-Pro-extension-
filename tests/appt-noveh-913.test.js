#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('appt-noveh-913.test.js');
// (v9.7.913) TWO FIXES FROM THE 12/9 EXPORT. Owner, 12/9: "yes add both to the next build".
//  (1) Kia Baytown lead 3126698551 (AI Buying Signals): the appointment with their salesperson was set for Saturday and both drafts
//      ended "Would you like to come in and go over the options with him?" / "Want to come back in ...?". An appointment confirmation
//      holds the visit entirely (level 3, a hard hold), its rules say they are already coming, and the guard drops a come-in question.
//  (2) Toyota Baytown lead 3126836993 (TradePending): "There isn't a vehicle listed on this inquiry; are you looking for another Toyota
//      or a different make?" (shipped). The 896 guard took only a leading clause; the sentence form goes too.
// Executes _lpHouseGuard, _lpVisitDecision and buildUserPrompt's confirmation rules (by source). Placeholder data only.
//
// Usage: node tests/appt-noveh-913.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: appt-noveh-913.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  // (v9.7.937) the clock is pinned to a Monday morning: on the real clock a Saturday evening moved "Friday at 2 PM" to Saturday (a past day)
  sb.__NOW = CT(2026, 12, 14, 10, 0);
  run('(function(){ var RD = Date; function FD(){ var FIX = globalThis.__NOW; if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return globalThis.__NOW; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  const H = (t, x, ch) => { const ol = sb.console.log; sb.console.log = () => {}; try { sb.__L = Object.assign({ vehicle: '2027 Kia Sorento LX', lastInboundMsg: '', history: '', dealerId: '6190' }, x || {}); run('lastScrapedData = globalThis.__L'); return run('_lpHouseGuard')(t, ch || 'sms'); } finally { sb.console.log = ol; } };

  console.log(' 1. lead 3126698551: the appointment is set -- they are already coming:');
  check('"Want to come back in and go over the new options with him?" goes; the confirmation stays', () =>
    H('Test, the Sorento LX is here for your Saturday visit with the team. Want to come back in and go over the new options with him?\nAgentname', { hasApptSet: true }),
    'Test, the Sorento LX is here for your Saturday visit with the team.\nAgentname');
  check('"Would you like to come in and go over the options?" goes from the longer draft', () =>
    H('Test, the Sorento LX is here, and your Saturday appointment is set. We’ll be ready to show it to you. Would you like to come in and go over the options?\nAgentname', { hasApptSet: true }),
    'Test, the Sorento LX is here, and your Saturday appointment is set. We’ll be ready to show it to you.\nAgentname');
  const vd = (lines) => { const r = run('_lpVisitDecision')(lines.join('\n'), ''); return [r.level, r.owner]; };
  check('the visit decision: the confirmation is a level-3 hold (no visit push), owned by it; a hard hold the Add Appt chip does not override', () =>
    [vd(['TASK: Appointment is already confirmed. Write a warm confirmation message — NOT a new close or re-pitch.']), run('_LP_VISIT_HARD').indexOf('the APPOINTMENT CONFIRMATION (they are already coming)') >= 0],
    [[3, 'the APPOINTMENT CONFIRMATION (they are already coming)'], true]);
  check('its rules say not to ask whether they would like to come in', () => /- Do NOT ask whether they would like to come in, stop by or visit -- they are already coming/.test(src), true);
  check('control: they asked to reschedule -> the invitation stays; no appointment set -> it stays', () =>
    [H('Test, would you like to come in Friday at 2 PM instead?\nAgentname', { hasApptSet: true, lastInboundMsg: 'I need to reschedule' }),
     H('Test, the Sorento is here. Would you like to come in and see it?\nAgentname', { hasApptSet: false })],
    ['Test, would you like to come in Friday at 2 PM instead?\nAgentname', 'Test, the Sorento is here. Would you like to come in and see it?\nAgentname']);

  console.log(' 2. lead 3126836993: "There isn\'t a vehicle listed on this inquiry" is not said to the customer:');
  check('the shipped email -> "Are you looking for another Toyota or a different make?"', () =>
    H('Subject: Camry\n\nTest,\n\nI can get a current appraisal of your 2016 Camry XLE. There isn’t a vehicle listed on this inquiry; are you looking for another Toyota or a different make?\n\nAgent Name', { vehicle: '', dealerId: '6189' }, 'email'),
    'Subject: Camry\n\nTest,\n\nI can get a current appraisal of your 2016 Camry XLE. Are you looking for another Toyota or a different make?\n\nAgent Name');
  check('"There isn\'t a vehicle attached to your inquiry, so I don\'t want to point you toward the wrong one." goes whole; after a name, the next part follows it', () =>
    [H('Test, I can get a fresh assessment of your Camry. There isn’t a vehicle attached to your inquiry, so I don’t want to point you toward the wrong one. What model are you shopping for?\nAgentname', { vehicle: '' }),
     H('Test, there isn’t a vehicle listed on this inquiry; what are you shopping for?\nAgentname', { vehicle: '' })],
    ['Test, I can get a fresh assessment of your Camry. What model are you shopping for?\nAgentname', 'Test, what are you shopping for?\nAgentname']);
  check('control: "there is no rush" is not about the vehicle', () => H('Test, there is no rush. What are you shopping for?\nAgentname', { vehicle: '' }), 'Test, there is no rush. What are you shopping for?\nAgentname');
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
