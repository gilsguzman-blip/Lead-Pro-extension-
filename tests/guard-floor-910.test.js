#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('guard-floor-910.test.js');
// (v9.7.910) THE UNASKED-POWERTRAIN GUARD (v9.7.908) CUT DRAFTS TO PIECES. 12/8, Audi Lafayette, on 909: lead 3123569036 (a 2018
// Titan, "DRIVETRAIN: 4WD -- VinSolutions' own record of this unit" on every grab) got a text of "[NAME]?" and an email of a
// greeting over a signature, then "Or would two-wheel drive work too?"; lead 3124513029 (a 2026 Camry SE) got "A practical setup
// for everyday driving." Owner, 12/8: "yes build 910".
//  (1) A question is never touched. (2) Clauses split at commas and before "and"; a clause after a dropped one stays only if it
//      stands as a sentence of its own, else it goes too -- "so/which/that ..." always goes. (3) A draft is never cut to no message.
//  (4) The unit's DRIVETRAIN line is printed only once the drivetrain has come up.
// Executes _lpUnaskedPowertrainGuard and populateFromData. Placeholder data only.
//
// Usage: node tests/guard-floor-910.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: guard-floor-910.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const LEAD = (x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2018 Nissan Titan SV', condition: 'Used', stockNum: 'TEST001A',
  vin: 'TESTVIN0000000001', dealerId: '21135', store: 'Audi Lafayette', leadSource: 'Cargurus', convState: 'active-follow-up', leadAgeDays: 7, totalNoteCount: 6,
  lastInboundMsg: '', relationshipSignals: { unansweredQuestions: [] }, history: '', conversationBrief: '', context: '', voiDrivetrain: '4WD' }, x || {});

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const guard = (t, x) => quiet(() => { sb.__L = LEAD(x); run('lastScrapedData = globalThis.__L'); return run('_lpUnaskedPowertrainGuard')(t, 'sms'); });

  console.log(' 1. lead 3123569036 (Titan) and 3124513029 (Camry): what 909 did to them:');
  check('"Test, is 4WD a must for you?" stays a question (909: "Test?")', () => guard('Test, is 4WD a must for you?\nAgentname'), 'Test, is 4WD a must for you?\nAgentname');
  check('"... in Java Metallic and it is 4WD. Is 4WD a must, or would two-wheel drive work too?" -> the color stays, the question stays (909: "Test, or would ...")', () =>
    guard('Test, the 2018 Nissan Titan SV is finished in Java Metallic and it is 4WD. Is 4WD a must, or would two-wheel drive work too?\nAgentname'),
    'Test, the 2018 Nissan Titan SV is finished in Java Metallic. Is 4WD a must, or would two-wheel drive work too?\nAgentname');
  check('"The 2026 Camry SE has a 2.5L 4-cylinder hybrid, a practical setup ..." -> the whole sentence goes (909: "A practical setup for everyday driving.")', () =>
    guard('Subject: Camry\n\nTest,\n\nThe 2026 Camry SE has a 2.5L 4-cylinder hybrid, a practical setup for everyday driving. Is there a feature you need your next car to have?\n\nAgent Name', { vehicle: '2026 Toyota Camry SE', voiDrivetrain: '' }),
    'Subject: Camry\n\nTest,\n\nIs there a feature you need your next car to have?\n\nAgent Name');
  check('a draft that is only the fact is left as it was, never cut to a name and a signature', () => guard('Test, the Titan is 4WD.\nAgentname'), 'Test, the Titan is 4WD.\nAgentname');
  check('"..., so it is smooth around town" leans on the clause that went, and goes with it', () =>
    guard('Test, the LE has a 2.5L 4-cylinder with a CVT, so it is smooth around town. Would 2 PM work?\nAgentname', { vehicle: '2026 Toyota Sienna LE', voiDrivetrain: '' }), 'Test, would 2 PM work?\nAgentname');
  check('control: v9.7.908\'s Sienna fix stands ("..., and I can confirm ..." stays)', () =>
    guard('Test, the 2026 Sienna is hybrid-only, and I can confirm the setup before your visit. Would 10 AM work?\nAgentname', { vehicle: '2026 Toyota Sienna LE', voiDrivetrain: '', stockNum: '', vin: '' }),
    'Test, I can confirm the setup before your visit. Would 10 AM work?\nAgentname');
  check('control: "black and white" is not split apart; only the drivetrain clause goes', () =>
    guard('Test, it is black and white inside, and it comes with all-wheel drive. Would 2 PM work?\nAgentname', { vehicle: '2027 Honda CR-V EX-L', voiDrivetrain: '' }), 'Test, it is black and white inside. Would 2 PM work?\nAgentname');

  console.log(' 2. the unit\'s DRIVETRAIN line waits until the drivetrain comes up:');
  const ctx = (x) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(LEAD(x)); return String(run('leadContext')); });
  check('lead 3123569036: nobody asked -> no "DRIVETRAIN: 4WD -- VinSolutions\' own record of this unit"', () => /\nDRIVETRAIN: /.test(ctx()), false);
  check('...asked "is it 4x4?" -> the line, as before', () => /\nDRIVETRAIN: 4WD \(four-wheel drive\) -- VinSolutions' own record of this unit\./.test(ctx({ lastInboundMsg: 'Is it 4x4?' })), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
