#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('drivetrain-903.test.js');
// (v9.7.903) THE INVENTORY NOW CARRIES THE DRIVETRAIN. Owner, 12/3: "I updated the report to include drivetrain. Can you adjust
// accordingly?" -- vAuto's "Drivetrain Type" (FWD, AWD, 4WD, RWD on every unit), published as unit.drive. Executes the shipped
// _lpComparables, _lpComparablesWithUnits, _lpRankComparables, _lpLeadUnitDrive and _lpDriveLine. Placeholder data only.
//
// Usage: node tests/drivetrain-903.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: drivetrain-903.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const U = (stock, vehicle, drive, x) => Object.assign({ stock, vin: 'TESTVIN' + stock, vehicle, year: +vehicle.slice(0, 4), make: 'Toyota', model: vehicle.split(' ').slice(2).join(' '),
  condition: 'new', certified: false, class: 'SUV, Compact Sport Utility', color: 'Blueprint', price: 34000, odometer: 5, daysOnLot: 20 }, drive ? { drive } : {}, x || {});
const INV = [U('R0', '2026 Toyota RAV4 XLE', 'AWD'), U('R1', '2026 Toyota RAV4 LE', 'FWD', { daysOnLot: 1 }), U('R2', '2026 Toyota RAV4 XLE', 'AWD', { daysOnLot: 10 }),
  U('R3', '2026 Toyota RAV4 XLE Premium', null, { daysOnLot: 5 })];

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (n) => { const x = run('typeof ' + n + ' === "function" ? ' + n + ' : null'); if (!x) throw new Error(n + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  sb.__INV = INV; run('_lpValueFactCache = { "6189": { inv: { units: globalThis.__INV } } };');

  console.log(' 1. each alternative carries its drivetrain:');
  check('"(color, AWD)" when the unit has it; "(color)" when it does not', () =>
    quiet(() => fn('_lpComparables')('2026 Toyota RAV4 XLE', INV, 'R0', null, 3, { cond: 'new', showDrive: true })).sort(),
    ['2026 Toyota RAV4 LE (Blueprint, FWD)', '2026 Toyota RAV4 XLE (Blueprint, AWD)', '2026 Toyota RAV4 XLE Premium (Blueprint)']);
  check('...in the sold-pivot list too', () => quiet(() => fn('_lpComparablesWithUnits')('2026 Toyota RAV4 XLE', INV, 'R0', null, 3, { cond: 'new', showDrive: true })).map(c => c.text).sort(),
    ['2026 Toyota RAV4 LE (Blueprint, FWD)', '2026 Toyota RAV4 XLE (Blueprint, AWD)', '2026 Toyota RAV4 XLE Premium (Blueprint)']);
  check('(v9.7.908) the drivetrain not in play (no showDrive) -> "(color)" only: a printed fact is one the model can volunteer', () =>
    quiet(() => fn('_lpComparables')('2026 Toyota RAV4 XLE', INV, 'R0', null, 3, { cond: 'new' })).sort(),
    ['2026 Toyota RAV4 LE (Blueprint)', '2026 Toyota RAV4 XLE (Blueprint)', '2026 Toyota RAV4 XLE Premium (Blueprint)']);
  check('control: a feed without drivetrain reads exactly as before', () => quiet(() => fn('_lpComparables')('2026 Toyota RAV4 XLE', INV.map(u => { const c = Object.assign({}, u); delete c.drive; return c; }), 'R0', null, 3, { cond: 'new' })).sort(),
    ['2026 Toyota RAV4 LE (Blueprint)', '2026 Toyota RAV4 XLE (Blueprint)', '2026 Toyota RAV4 XLE Premium (Blueprint)']);

  console.log(' 2. alternatives follow the drivetrain:');
  const rank = (o) => quiet(() => fn('_lpRankComparables')('2026 Toyota RAV4 XLE', INV, 'R0', null, Object.assign({ cond: 'new' }, o))).map(x => x.u.stock);
  check('AWD required: a unit we know is FWD is never offered (one with none on record still can be)', () => rank({ drive: 'AWD', driveRequired: true }).sort(), ['R2', 'R3']);
  check('the car they asked about is AWD: all-wheel units first, the FWD one last', () => rank({ drive: 'AWD' }).slice(-1), ['R1']);
  check('control: no drivetrain in play -> the ranking is unchanged', () => rank({}), rank({ drive: '' }));

  console.log(' 3. what the draft may say:');
  const line = (d) => fn('_lpDriveLine')(Object.assign({ dealerId: '6189', vehicle: '2026 Toyota RAV4 XLE', lastInboundMsg: 'Is it awd?' }, d));
  check('VinSolutions has no drivetrain for the car on the lead -> our inventory record answers', () =>
    /The 2026 Toyota RAV4 XLE on this lead is AWD \(all-wheel drive\) \(our inventory record of this unit\) -- answer with that\./.test(line({ stockNum: 'R0', voiDrivetrain: '' })), true);
  check('VinSolutions\' record still comes first', () => /is FWD \(front-wheel drive\) \(VinSolutions' record of this unit\)/.test(line({ stockNum: 'R0', voiDrivetrain: 'FWD' })), true);
  check('any other vehicle: stated only where its drivetrain is printed beside it; otherwise never', () =>
    /For any OTHER vehicle[^\n]*only where its drivetrain is printed beside it in this prompt \(our inventory record\), say it\. Where none is printed we do NOT have it: do not say it is AWD, FWD, RWD or 4WD\./.test(line({ stockNum: 'R0' })), true);
  check('control: a unit with no drivetrain on record -> nothing stated for the car on the lead', () => /on this lead is/.test(line({ stockNum: 'R3', voiDrivetrain: '' })), false);
  check('AWD required: the same rule', () => /They told us AWD is required[^\n]*only where its drivetrain is printed beside it[^\n]*say you will make sure what you send them is AWD\./.test(line({ stockNum: 'R3', lastInboundMsg: 'AWD is a must' })), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
