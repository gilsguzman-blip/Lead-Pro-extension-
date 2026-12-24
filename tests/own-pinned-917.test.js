#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('own-pinned-917.test.js');
// (v9.7.917) THE PANEL'S VEHICLE IS THE CAR WE SOLD THEM, AND THE LEAD HAS NO VEHICLE OF INTEREST. Toyota Baytown lead 3128615608
// (12/11, TradePending): VinSolutions' record of the lead lists no vehicle of interest and one trade (a 2023 RAV4 Hybrid LE), but
// its Vehicle Info box shows the 2025 Camry we sold them, with that car's VIN. Lead Pro pinned the Camry as the car they want, and a
// draft that went out said "TradePending gave you an initial offer on your 2025 Camry". Owner: "Agent's chat pulled the 2025
// previously sold car and not the secondary vehicle that was actually the trade vehicle on the lead a 2023 Rav4."
// Executes populateFromData. Placeholder data only.
//
// Usage: node tests/own-pinned-917.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: own-pinned-917.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const HIST = '[12/11/2026 8:57 AM] [AGENT] Outbound phone call (No Contact)\n  By: Agent Name\n  vmb is full\n[12/10/2026 7:06 PM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const quiet = (g) => { const ol = sb.console.log; sb.console.log = () => {}; try { return g(); } finally { sb.console.log = ol; } };
  const LEAD = (x, pd) => Object.assign({ agent: 'Agent Name', phone: '(555) 010-0199', email: 'test@example.com', name: 'Test Buyer', firstName: 'Test',
    vehicle: '2025 Toyota Camry', vehicleRaw: '2025 Toyota Camry', vin: 'TESTVIN0000000001', stockNum: '', priorSoldVehicle: '2025 Toyota Camry', ownedVehicle: '2025 Toyota Camry',
    tradeDescription: '2023 Toyota RAV4 Hybrid LE', leadSource: 'Tradepending', dealerId: '6189', store: 'Community Toyota Baytown', convState: 'active-follow-up',
    history: HIST, conversationBrief: '', context: HIST,
    _pdDiag: pd === null ? undefined : { present: true, pd: Object.assign({ vois: 0, trades: 1 }, pd || {}) } }, x || {});
  const pfd = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(d); return { d, c: String(run('leadContext')) }; });

  console.log(' 1. no vehicle of interest on the record, and the panel\'s car is the one we sold them:');
  const r = pfd(LEAD());
  check('the Vehicle of Interest is treated as empty, and the VIN goes with it', () => [r.d.vehicle, r.d.vin, r.d.ownedVehicle, (r.d._lpOwnPinned || {}).vehicle], ['', '', '2025 Toyota Camry', '2025 Toyota Camry']);
  check('the prompt: no "Vehicle of Interest: 2025 Toyota Camry", no "VIN on file but no stock number"', () =>
    [/Vehicle of Interest: 2025 Toyota Camry/.test(r.c), /VIN on file but no stock number/.test(r.c)], [false, false]);
  check('their own car is named as NOT the trade; the trade is the RAV4', () =>
    [/2025 Toyota Camry — No vehicle of interest is confirmed\. The trade on THIS lead is their 2023 Toyota RAV4 Hybrid LE, NOT this car: never call this car their trade/.test(r.c),
     /You may reference this as a potential trade-in/.test(r.c)], [true, false]);

  console.log(' 2. controls -- the vehicle stays:');
  check('the record lists a vehicle of interest (vois 1)', () => pfd(LEAD({}, { vois: 1 })).d.vehicle, '2025 Toyota Camry');
  check('no page data to read', () => pfd(LEAD({}, null)).d.vehicle, '2025 Toyota Camry');
  check('a lease-end / loyalty lead (their own car is the point)', () => pfd(LEAD({ leadSource: 'Toyota Lease Maturity' })).d.vehicle, '2025 Toyota Camry');
  check('a different car from the one we sold them', () => pfd(LEAD({ vehicle: '2026 Toyota Tacoma', vehicleRaw: '2026 Toyota Tacoma' })).d.vehicle, '2026 Toyota Tacoma');
  check('the lead carries a stock number (a unit of ours)', () => pfd(LEAD({ stockNum: 'TEST001A' })).d.vehicle, '2025 Toyota Camry');
  check('no other trade: the own-car line keeps its trade-in hook', () => {
    const x = pfd(LEAD({ tradeDescription: '' })); return [x.d.vehicle, /You may reference this as a potential trade-in/.test(x.c)]; }, ['', true]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
