#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('drive-power-905.test.js');
// (v9.7.905) THE INVENTORY ANSWER MATCHES THE DRIVETRAIN AND HYBRID OR GAS. Honda Baytown lead 3125637617 (log436): the customer
// asked for "a new 2027 Honda CR-V EX-L AWD in Crystal Black Pearl with black interior". Both black EX-Ls in the feed were FWD, the
// "WHAT WE HAVE" answer matched on trim and color only (and still said the feed had no drivetrain), the lead's DRIVETRAIN line called
// the customer's AWD request "VinSolutions' own record of this unit", and the draft said the EX-L AWD was in stock in black. Owner,
// 12/4: build it for every drivetrain and for hybrid against gas; "AWD vs 4WD are slightly different in tech".
// Executes _lpWhatWeHave, _lpDriveWanted, _lpPowerWanted, _lpUnitPower, _lpDriveLine and populateFromData. Placeholder data only.
//
// Usage: node tests/drive-power-905.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: drive-power-905.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const NOW = new Date(2026, 11, 4, 11, 0).getTime();
let n = 0;
const U = (vehicle, color, interior, drive, x) => Object.assign({ stock: 'TEST' + (++n) + 'U', vin: '', vehicle, year: +vehicle.slice(0, 4), make: vehicle.split(' ')[1],
  model: vehicle.split(' ').slice(2).join(' '), condition: 'new', certified: false, class: 'SUV', color, interior, odometer: 5, daysOnLot: 20, price: 38000,
  stockNum: 'TEST' + n + 'U' }, drive ? { drive } : {}, x || {});
const HONDA = [
  U('2027 Honda CR-V EX-L', 'Crystal Black Pearl', 'Black Leather', 'FWD'),
  U('2027 Honda CR-V EX-L', 'Crystal Black Pearl', 'Gray Leather', 'FWD'),
  U('2027 Honda CR-V EX-L', 'Urban Gray Pearl', 'Black Leather', 'AWD'),
  U('2027 Honda CR-V EX-L', 'Radiant Red Metallic', 'Gray Leather', 'AWD'),
  U('2027 Honda CR-V Hybrid Sport Touring', 'Crystal Black Pearl', 'Gray Leather', 'AWD', { price: 44000 }),
  U('2027 Honda CR-V Hybrid Sport-L', 'Platinum White Pearl', 'Black Leather', 'FWD', { price: 41000 }),
];
const TOYOTA = [
  U('2026 Toyota Tacoma TRD Sport', 'Ice Cap', 'Black Cloth', '4WD'),
  U('2026 Toyota Tacoma TRD Sport', 'Ice Cap', 'Black Cloth', 'RWD'),
  U('2026 Toyota Tacoma Hybrid TRD Off Road', 'Ice Cap', 'Black Cloth', '4WD', { price: 52000 }),
  U('2027 Toyota Camry SE', 'Wind Chill Pearl', 'Black Fabric', 'FWD'),
  U('2026 Toyota Grand Highlander Limited', 'Wind Chill Pearl', 'Black Leather', 'AWD'),
  U('2026 Toyota RAV4 Plug-In Hybrid XSE', 'Wind Chill Pearl', 'Black Leather', 'AWD'),
];
const NODRIVE = [U('2027 Honda CR-V EX-L', 'Crystal Black Pearl', 'Black Leather', null), U('2027 Honda CR-V EX-L', 'Urban Gray Pearl', 'Black Leather', null)];
const MIXED = NODRIVE.concat([U('2027 Honda CR-V LX', 'Urban Gray Pearl', 'Black Cloth', 'AWD', { price: 31000 })]);   // the feed carries drivetrain; two units have none
const D = (x) => Object.assign({ autoLeadId: 'TEST001A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Honda CR-V EX-L',
  condition: 'New', dealerId: '6191', store: 'Community Honda Baytown', leadSource: 'Dealer Website', convState: 'active-follow-up', leadAgeDays: 0, totalNoteCount: 3,
  phone: '(555) 010-0199', email: 'test@example.com', relationshipSignals: { unansweredQuestions: [], customerCommitments: [], agentCommitments: [] },
  history: '', conversationBrief: '', context: '', voiDrivetrain: '' }, x || {});

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (nm) => { const x = run('typeof ' + nm + ' === "function" ? ' + nm + ' : null'); if (!x) throw new Error(nm + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  run('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  const setInv = (id, units) => { sb.__U = units; run('_lpValueFactCache["' + id + '"] = { inv: { units: globalThis.__U, generated: new Date().toISOString() }, fetchedAt: Date.now(), invSettledAt: Date.now() };'); };
  setInv('6191', HONDA); setInv('6189', TOYOTA); setInv('24399', NODRIVE);
  const www = (x) => { const w = quiet(() => fn('_lpWhatWeHave')(D(x))); return w ? w.text : '(no answer)'; };
  const line = (t, rx) => (t.split('\n').find(l => rx.test(l)) || '');

  console.log(' 1. lead 3125637617: the drivetrain they asked for is matched against the units:');
  const t1 = www({ lastInboundMsg: 'I am shopping for a new 2027 Honda CR-V EX-L AWD in Crystal Black Pearl with black interior. Do you have one?', voiDrivetrain: 'AWD' });
  check('"EX-L AWD in Crystal Black Pearl": NONE in stock (both black EX-Ls are FWD); it said IN STOCK', () =>
    [/The 2027 CR-V EX-L AWD in black: NONE in stock today\./.test(t1), /IN STOCK --/.test(t1)], [true, false]);
  check('...the black ones are named as NOT AWD, each with FWD printed beside it', () =>
    /The 2027 CR-V EX-L in black, but NOT AWD: 2027 CR-V EX-L \(Crystal Black Pearl, Black Leather interior, FWD\); 2027 CR-V EX-L \(Crystal Black Pearl, Gray Leather interior, FWD\)\. [^\n]*never call any of these AWD/.test(t1), true);
  check('...and the AWD EX-Ls in other colors are offered (Urban Gray, Radiant Red); no FWD unit among them', () =>
    [/The EX-L AWD in other colors: [^\n]*Urban Gray Pearl, Black Leather interior, AWD[^\n]*Radiant Red Metallic, Gray Leather interior, AWD/.test(t1), /other colors:[^\n]*FWD/.test(t1)], [true, false]);
  check('the old "The feed does not list drivetrain" line is gone; drivetrain is stated only where printed', () =>
    [/feed does not list drivetrain/.test(t1), /never call a unit AWD unless AWD is printed beside it\./.test(t1)], [false, true]);
  check('VinSolutions\' AWD alone, on a lead with no unit, is the request: the same NONE ("Do you have it in black?")', () =>
    /The 2027 CR-V EX-L AWD in black: NONE in stock today\./.test(www({ lastInboundMsg: 'Do you have it in black?', voiDrivetrain: 'AWD' })), true);
  const t0 = www({ lastInboundMsg: 'Do you have the EX-L in black?' });
  check('control: no drivetrain asked -> IN STOCK as before; (v9.7.908) no drivetrain printed, and none to be stated', () =>
    [/The 2027 CR-V EX-L in black: IN STOCK -- 2027 CR-V EX-L \(Crystal Black Pearl, Black Leather interior\); 2027 CR-V EX-L \(Crystal Black Pearl, Gray Leather interior\)\./.test(t0),
     /The drivetrain has not come up: do not state AWD, FWD, 4WD or RWD for any unit\./.test(t0)], [true, true]);
  check('control: "it doesn\'t need to be AWD" and "AWD or FWD is fine" ask for no one drivetrain', () =>
    [/black: IN STOCK/.test(www({ lastInboundMsg: 'Do you have the EX-L in black? It does not need to be AWD.' })),
     /black: IN STOCK/.test(www({ lastInboundMsg: 'Do you have the EX-L in black? AWD or FWD is fine.' }))], [true, true]);
  check('control: a sentence about the car they drive now is not a request ("I drive an AWD Subaru")', () =>
    /black: IN STOCK/.test(www({ lastInboundMsg: 'I drive an AWD Subaru now. Do you have the EX-L in black?' })), true);

  console.log(' 2. every drivetrain matches only itself (AWD and 4WD are different systems):');
  const tc = (msg) => www({ dealerId: '6189', store: 'Community Toyota Baytown', vehicle: '2026 Toyota Tacoma TRD Sport', lastInboundMsg: msg });
  const tA = tc('Do you have a TRD Sport AWD in Ice Cap?');
  check('AWD asked, only 4WD and RWD here -> NONE; the 4WD is NOT AWD and the line says so', () =>
    [/: NONE in stock today\./.test(line(tA, /^- The 2026 Tacoma TRD Sport AWD/)), /but NOT AWD: [^\n]*4WD\)[^\n]*AWD and 4WD are different systems/.test(tA)], [true, true]);
  check('4x4 asked -> the 4WD one is IN STOCK, the RWD one is not listed as theirs', () => {
    const t = line(tc('Do you have a TRD Sport 4x4 in Ice Cap?'), /^- The 2026 Tacoma TRD Sport 4WD/); return [/IN STOCK --[^\n]*4WD\)/.test(t), /RWD/.test(t)]; }, [true, false]);
  check('2WD asked -> the RWD one is IN STOCK; FWD asked -> NONE', () =>
    [/IN STOCK --[^\n]*RWD\)/.test(line(tc('Do you have a 2WD TRD Sport in Ice Cap?'), /^- The 2026 Tacoma TRD Sport 2WD/)),
     /NONE in stock/.test(line(tc('Do you have a front-wheel drive TRD Sport in Ice Cap?'), /^- The 2026 Tacoma TRD Sport FWD/))], [true, true]);
  const tU = quiet(() => { setInv('6191', MIXED); try { return www({ lastInboundMsg: 'Do you have the EX-L AWD in black?' }); } finally { setInv('6191', HONDA); } });
  check('a unit with no drivetrain on record is neither confirmed nor denied: "does not show whether", never IN STOCK or NONE', () =>
    [/the inventory record does not show whether this one is AWD -- 2027 CR-V EX-L \(Crystal Black Pearl, Black Leather interior\)\. NEVER say one is or is not AWD/.test(tU), /IN STOCK|NONE in stock/.test(tU)], [true, false]);

  const tO = quiet(() => { setInv('6191', NODRIVE); try { return www({ vehicle: '2027 Honda CR-V EX-L AWD', lastInboundMsg: 'Do you have the EX-L AWD in black?' }); } finally { setInv('6191', HONDA); } });
  check('control: a feed published before it carried drivetrain (no unit has one) -> IN STOCK and the old line, as before', () =>
    [/black: IN STOCK/.test(tO), /The feed does not list drivetrain: do not state AWD or 2WD for these units\./.test(tO)], [true, true]);
  console.log(' 3. hybrid or gas:');
  const up = (v) => fn('_lpUnitPower')({ vehicle: v, year: +v.slice(0, 4) }, fn('_lpHybridYears')(HONDA.concat(TOYOTA)));
  check('named hybrid / plug-in -> HYBRID / PLUG-IN; same model and year as a named hybrid -> GAS', () =>
    [up('2027 Honda CR-V Hybrid Sport-L'), up('2026 Toyota RAV4 Plug-In Hybrid XSE'), up('2027 Honda CR-V EX-L'), up('2026 Toyota Tacoma TRD Sport')], ['HYBRID', 'PLUG-IN', 'GAS', 'GAS']);
  check('hybrid-only models named without the word -> HYBRID (2027 Camry SE, 2026 Sienna LE); a 2024 Camry LE is not', () =>
    [up('2027 Toyota Camry SE'), up('2026 Toyota Sienna LE 8 Passenger'), up('2024 Toyota Camry LE')], ['HYBRID', 'HYBRID', '']);
  check('control: no named hybrid of that model and year, not hybrid-only -> the record cannot say', () => up('2026 Toyota Grand Highlander Limited'), '');
  const tH = www({ vehicle: '2027 Honda CR-V', lastInboundMsg: 'Do you have a CR-V hybrid in black?' });
  check('"a CR-V hybrid in black" -> only the hybrid is IN STOCK (it listed the gas EX-Ls with it)', () =>
    /^- The 2027 CR-V hybrid in black: IN STOCK -- 2027 CR-V Hybrid Sport Touring \(Crystal Black Pearl, Gray Leather interior\)\.$/m.test(tH), true);
  const tE = www({ lastInboundMsg: 'Do you have the EX-L as a hybrid in black?' });
  check('"the EX-L as a hybrid" -> NONE; the black EX-Ls are named as NOT hybrid, labeled gas', () =>
    [/The 2027 CR-V EX-L hybrid in black: NONE in stock today\./.test(tE), /but NOT hybrid: 2027 CR-V EX-L \(Crystal Black Pearl, Black Leather interior, gas\)/.test(tE)], [true, true]);
  const tG = www({ vehicle: '2027 Honda CR-V Hybrid Sport-L', lastInboundMsg: 'Do you have one in white? I would prefer gas, not the hybrid.' });
  check('gas asked on a trim built only as a hybrid -> NONE, and "comes only as a hybrid"', () =>
    [/The 2027 CR-V Sport-L in white, gas \(not a hybrid\): NONE in stock today\./.test(tG), /The Sport-L comes only as a hybrid/.test(tG)], [true, true]);
  check('control: "I am trading my Accord hybrid" is not a request for a hybrid', () =>
    /black: IN STOCK/.test(www({ lastInboundMsg: 'I am trading my 2019 Accord hybrid. Do you have the EX-L in black?' })), true);
  check('control: "gas mileage" is not a request for gas; a gas Camry is NONE (every 2027 Camry is a hybrid)', () =>
    [fn('_lpPowerWanted')(D(), 'What is the gas mileage on the EX-L?'),
     /NONE in stock/.test(www({ dealerId: '6189', vehicle: '2027 Toyota Camry SE', lastInboundMsg: 'Do you have a Camry SE? I want the gas one.' }))], ['', true]);

  console.log(' 4. the lead\'s own drivetrain line:');
  const ctx = (x) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(D(x)); return String(run('leadContext')); });
  const c1 = ctx({ voiDrivetrain: 'AWD', lastInboundMsg: 'Do you have the EX-L AWD in black?' });
  check('no stock number or VIN -> "DRIVETRAIN THEY ASKED FOR", never "VinSolutions\' own record of this unit"', () =>
    [/\nDRIVETRAIN THEY ASKED FOR: AWD \(all-wheel drive\) -- from their request in VinSolutions\. No car is attached to this lead/.test(c1), /own record of this unit/.test(c1)], [true, false]);
  check('...and the drivetrain question names it as their request, never "on this lead is AWD"', () =>
    [/Their request names AWD \(all-wheel drive\)/.test(c1), /on this lead is AWD/.test(c1)], [true, false]);
  check('control: a unit on the lead (stock number) -> VinSolutions\' record of the unit, as before', () =>
    /\nDRIVETRAIN: AWD \(all-wheel drive\) -- VinSolutions' own record of this unit\./.test(ctx({ voiDrivetrain: 'AWD', stockNum: 'TEST002B', lastInboundMsg: 'Is it AWD?' })), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
