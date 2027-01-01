#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('form-drive-916.test.js');
require('./lib/ordinary-day.js');   // (v9.7.940) its drafts offer evening times today
// (v9.7.916) A LEAD FORM'S VEHICLE FIELD IS NOT THE CUSTOMER RAISING THE DRIVETRAIN. Kia Baytown lead 3128579498 (12/10, TrueCar):
// the whole inquiry was the form's "VEHICLE: 2025 Toyota 4Runner Limited RWD Heritage Blue / PORTOBELLO", and it read as "They asked
// about the drivetrain" -- both drafts opened "the 4Runner ... is rear-wheel drive". Owner: "Model is announcing the drivetrain again
// I don't see if it was asked about". VinSolutions' body-style tag ("4Runner Limited (4dr 4x2)") does not raise it either. And when
// the unasked-powertrain guard drops "the 2025 4Runner SR5 here is rear-wheel drive", the car carries to the "it" that follows.
// Executes _lpDriveAsked, _lpDriveRequired, _lpPtRaised, populateFromData and _lpHouseGuard. Placeholder data only.
//
// Usage: node tests/form-drive-916.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: form-drive-916.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const FORM = 'VEHICLE: 2025 Toyota 4Runner Limited RWD Heritage Blue / PORTOBELLO';
const BRIEF = 'CUSTOMER\'S INQUIRY — the customer\'s own words when they submitted this lead. This is what they actually asked for; address it directly:\n"' + FORM + '"\n';
const HIST = '[12/10/2026 4:37 PM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n[12/10/2026 4:37 PM] [CUSTOMER REQUEST FROM INQUIRY] ' + FORM + '\n';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (nm) => { const x = run('typeof ' + nm + ' === "function" ? ' + nm + ' : null'); if (!x) throw new Error(nm + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log; sb.console.log = () => {}; try { return g(); } finally { sb.console.log = ol; } };
  const LEAD = (x) => Object.assign({ agent: 'Agent Name', phone: '(555) 010-0199', email: 'test@example.com', name: 'Test Buyer', firstName: 'Test',
    vehicle: '2025 Toyota 4Runner Limited (4dr 4x2)', stockNum: 'TEST001A', vin: 'TESTVIN0000000001', voiDrivetrain: 'RWD', leadSource: 'Truecar/Beneplace',
    dealerId: '6190', store: 'Community Kia Baytown', convState: 'first-touch', lastInboundMsg: FORM, conversationBrief: BRIEF, history: HIST, context: BRIEF + HIST }, x || {});

  console.log(' 1. the form\'s vehicle field is not a drivetrain question:');
  check('"VEHICLE: ... Limited RWD ..." -> not asked, not required, not raised', () =>
    [fn('_lpDriveAsked')(LEAD()), fn('_lpDriveRequired')(LEAD()), fn('_lpPtRaised')(LEAD()).drive], [false, '', false]);
  check('...nor "Vehicle of interest:", "Trim:" or "Style:" fields', () =>
    ['Vehicle of interest: 2026 Kia Telluride SX AWD', 'Trim: XLE AWD', 'Style: Limited 4WD'].map(m => fn('_lpDriveAsked')(LEAD({ lastInboundMsg: m }))), [false, false, false]);
  check('VinSolutions\' body-style tag "(4dr 4x2)" on the vehicle does not raise it', () => fn('_lpPtRaised')(LEAD({ lastInboundMsg: 'Is it still available?', conversationBrief: '', history: '', context: '' })).drive, false);
  check('populateFromData: no "🚙 DRIVETRAIN QUESTION" line', () => quiet(() => {
    run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(LEAD()); return /DRIVETRAIN (?:QUESTION|REQUIREMENT)/.test(run('leadContext')); }), false);
  check('control: their own words still count -- "Is it AWD?", a form line plus "Comments: does it have 4WD?", "Need AWD"', () =>
    [fn('_lpDriveAsked')(LEAD({ lastInboundMsg: 'Is it AWD?' })), fn('_lpDriveAsked')(LEAD({ lastInboundMsg: FORM + '\nComments: does it have 4WD?' })), fn('_lpDriveRequired')(LEAD({ lastInboundMsg: 'Need AWD' }))],
    [true, true, 'AWD']);
  check('control: a drive in the vehicle they named ("Pilot AWD") still raises it', () =>
    fn('_lpPtRaised')(LEAD({ vehicle: '2026 Honda Pilot AWD', lastInboundMsg: 'Is it still available?', conversationBrief: '', history: '', context: '' })).drive, true);

  console.log(' 2. the drafts that shipped, through _lpHouseGuard -- the drive goes, the car stays:');
  const guard = (t) => quiet(() => { sb.__L = LEAD(); run('lastScrapedData = globalThis.__L'); return run('_lpHouseGuard')(t, 'sms'); });
  check('"the blue 2025 4Runner Limited is rear-wheel drive, and it\'s here." -> "the blue 2025 4Runner Limited is here."', () =>
    guard('Test, the blue 2025 4Runner Limited is rear-wheel drive, and it’s here. Would 5:45 PM or 6:30 PM today work better?\nAgent Name'),
    'Test, the blue 2025 4Runner Limited is here. Would 5:45 PM or 6:30 PM today work better?\nAgent Name');
  check('"the 2025 4Runner SR5 here is rear-wheel drive, but it\'s a different configuration ..." -> the SR5 carries over', () =>
    guard('Test, the 2025 4Runner SR5 here is rear-wheel drive, but it’s a different configuration from the Limited you asked about. Would 5:45 or 6:30 today work?\nAgent Name'),
    'Test, the 2025 4Runner SR5 here is a different configuration from the Limited you asked about. Would 5:45 or 6:30 today work?\nAgent Name');
  check('control: asked ("Is it RWD?") -> the answer stays', () => quiet(() => { sb.__L = LEAD({ lastInboundMsg: 'Is it RWD?' }); run('lastScrapedData = globalThis.__L');
    const t = 'Test, the 2025 4Runner Limited is rear-wheel drive, and it’s here. Would 5:45 work?\nAgent Name'; return run('_lpHouseGuard')(t, 'sms') === t; }), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
