#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('unasked-pt-908.test.js');
// (v9.7.908) A POWERTRAIN FACT NOBODY ASKED FOR DOES NOT GO OUT. Toyota Baytown lead 3126019539 (Edmunds, 12/5): the customer asked
// about a 2026 Sienna LE 8-passenger; the first text said "the 2026 Sienna is hybrid-only, and I can confirm the LE's 8-passenger
// setup ..." and the email "All 2026 Siennas are hybrid-only", from v9.7.719's background line ("Do NOT bring this up on your own").
// Owner, 12/5: "We can't have those sneaking through now that we have engine and drivetrain facts feeding the model."
//  (1) _lpPtRaised: hybrid/gas, drivetrain, engine/transmission came up only in the customer's own words, a staff note, the
//      inquiry, or the vehicle they named -- never our own texts or emails.
//  (2) The background reference is carried only once gas or hybrid has come up.
//  (3) _lpUnaskedPowertrainGuard (run first in _lpHouseGuard, on every text, email and voicemail) drops a clause that states one
//      that has not come up, keeping the rest of the sentence.
// Executes _lpPtRaised, populateFromData and the guard. Placeholder data only.
//
// Usage: node tests/unasked-pt-908.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: unasked-pt-908.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const E = (time, tag, title, body) => '[12/05/2026 ' + time + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const OURS = E('8:49 AM', 'AGENT', 'Outbound Text Message', 'Test, the 2026 Sienna is hybrid-only, and I can confirm the setup. Would 10:00 AM work?');
const SIENNA = (x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2026 Toyota Sienna LE 8-Passenger 4dr Minivan', condition: 'New',
  dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Edmunds', convState: 'active-follow-up', leadAgeDays: 0, totalNoteCount: 4, hasOutbound: true,
  lastInboundMsg: 'Interested in the 2026 Sienna LE 8 passenger', relationshipSignals: { unansweredQuestions: [] }, history: OURS, conversationBrief: OURS, context: '' }, x || {});
const TXT = 'Test, the 2026 Sienna is hybrid-only, and I can confirm the LE’s 8-passenger setup before your visit so it’s ready to see and drive. Would 10:00 AM or 10:45 AM today work better?\nAgentname';
const EML = 'Hi Test,\n\nYour Edmunds inquiry was for the 2026 Toyota Sienna LE with 8-passenger seating. All 2026 Siennas are hybrid-only, and I can confirm the setup before you come in.\n\nWould 10:00 AM work?\n\nAgent Name';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const raised = (x) => { const r = run('_lpPtRaised')(SIENNA(x)); return [r.power, r.drive, r.engine]; };
  const guard = (t, x, fnName) => quiet(() => { sb.__L = SIENNA(x); run('lastScrapedData = globalThis.__L'); return run(fnName || '_lpUnaskedPowertrainGuard')(t, 'sms'); });

  console.log(' 1. whether it came up -- their words, a staff note, the inquiry, the vehicle; never our own messages:');
  check('lead 3126019539: "Interested in the 2026 Sienna LE 8 passenger", our own text says "hybrid-only" -> nothing came up', () => raised(), [false, false, false]);
  check('"is it a hybrid?" -> hybrid/gas; a staff note "wants AWD" -> drivetrain; "no CVT please" -> engine/transmission', () =>
    [raised({ lastInboundMsg: 'Is it a hybrid?' })[0], raised({ history: OURS + E('9:00 AM', 'NOTE', 'General Note', 'By: Rep Name\n  Customer wants AWD.') })[1], raised({ lastInboundMsg: 'No CVT please.' })[2]], [true, true, true]);
  check('the inquiry block ("CUSTOMER\'S INQUIRY ... \\"BUILD: 2026 Toyota Camry Hybrid SE\\"") and the vehicle name ("CR-V Hybrid", "Pilot AWD")', () =>
    [raised({ lastInboundMsg: '', conversationBrief: 'CUSTOMER\'S INQUIRY — the customer\'s own words:\n"LEAD: BUILD (NEW) BUILD: 2026 Toyota Camry Hybrid SE"\n' })[0],
     raised({ vehicle: '2027 Honda CR-V Hybrid Sport-L' })[0], raised({ vehicle: '2026 Honda Pilot AWD Black Edition' })[1]], [true, true, true]);
  check('control: "I am trading my 2019 Accord hybrid" is about their car, not this one', () => raised({ lastInboundMsg: 'I am trading my 2019 Accord hybrid. Is the Sienna still there?' })[0], false);

  console.log(' 2. the background reference waits until gas or hybrid comes up:');
  const ctx = (x) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(SIENNA(x)); return String(run('leadContext')); });
  check('lead 3126019539 -> no "BACKGROUND -- powertrain reference" (it carried "Toyota Sienna 2026 and newer are hybrid-only")', () => /BACKGROUND — powertrain reference/.test(ctx()), false);
  check('...asked "does it come in gas?" -> carried, framed as not to be volunteered', () =>
    /BACKGROUND — powertrain reference \(new vehicles\)\. Do NOT bring this up on your own[^\n]*Toyota Sienna 2026 and newer are hybrid-only/.test(ctx({ lastInboundMsg: 'Does it come in gas?' })), true);

  console.log(' 3. the last step drops a powertrain clause nobody asked for:');
  check('the 8:49 text -> "Test, I can confirm the LE\'s 8-passenger setup ..." (the hybrid-only clause and its "and" are gone)', () => guard(TXT),
    'Test, I can confirm the LE’s 8-passenger setup before your visit so it’s ready to see and drive. Would 10:00 AM or 10:45 AM today work better?\nAgentname');
  check('the 8:49 email -> "All 2026 Siennas are hybrid-only" gone, the paragraph otherwise intact', () => guard(EML),
    'Hi Test,\n\nYour Edmunds inquiry was for the 2026 Toyota Sienna LE with 8-passenger seating. I can confirm the setup before you come in.\n\nWould 10:00 AM work?\n\nAgent Name');
  check('a sentence that is only the fact goes; a name left alone opens the next sentence', () =>
    [guard('Test, the Sienna is hybrid-only. I can have the LE ready. Would 10 AM work?'), guard('The Sienna is hybrid-only. Would 10 AM work?')],
    ['Test, I can have the LE ready. Would 10 AM work?', 'Would 10 AM work?']);
  check('drivetrain and engine too: "it comes with all-wheel drive"; "has a 1.5L turbo with a CVT, so it is smooth" (the "so" clause leans on it)', () =>
    [guard('Test, we have the Sienna LE in white, and it comes with all-wheel drive. Would 2 PM work?'), guard('Test, the LE has a 2.5L 4-cylinder with a CVT, so it is smooth around town. Would 2 PM work?')],
    ['Test, we have the Sienna LE in white. Would 2 PM work?', 'Test, would 2 PM work?']);
  check('it runs first in _lpHouseGuard (every text, email and voicemail passes through it)', () => !/hybrid-only/.test(guard(TXT, {}, '_lpHouseGuard')), true);
  check('control: they asked "is it a hybrid?" -> the answer stays', () => guard('Test, yes, the 2026 Sienna is hybrid-only. Would 10 AM work?', { lastInboundMsg: 'Is it a hybrid?' }),
    'Test, yes, the 2026 Sienna is hybrid-only. Would 10 AM work?');
  check('control: naming the vehicle is not a claim ("the CR-V Hybrid Sport-L is here", "the Q5 2.0T Premium is here")', () =>
    [guard('Test, the CR-V Hybrid Sport-L is here. Would 2 PM work?', { vehicle: '2027 Honda CR-V Hybrid Sport-L' }), guard('Test, the Q5 2.0T Premium is here. Would 2 PM work?', { vehicle: '2026 Audi Q5 2.0T Premium' })],
    ['Test, the CR-V Hybrid Sport-L is here. Would 2 PM work?', 'Test, the Q5 2.0T Premium is here. Would 2 PM work?']);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
