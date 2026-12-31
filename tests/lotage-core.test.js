#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('lotage-core.test.js');

/**
 * lotage-core.test.js — Lot Age web app v1.0 (lotage/lot-core.js).
 *
 * The app's one promise: within the cars that match what the customer asked for, the OLDEST
 * unit is listed first. These checks pin the three things that promise rests on:
 *   - age today = vAuto's Age as of the export date + days since that export;
 *   - a unit with no Age never sorts as the oldest (it goes last, shown as "?");
 *   - model families group trims and hybrids ("RAV4 Hybrid XLE" is a RAV4, "Grand Highlander"
 *     is not a Highlander).
 */
const path = require('path');
// Lot Age and Car Check each ship their own copy of lot-core.js (separate apps). run-all.sh runs
// this suite once per copy: no argument = lotage/, or pass carcheck/lot-core.js.
const CORE = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..', 'lotage', 'lot-core.js');
const L = require(CORE);
console.log('core: ' + path.relative(path.join(__dirname, '..'), CORE));

let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}

// ---- age ----
check('daysBetween across a month end', L.daysBetween('2026-10-30', '2026-11-02'), 3);
check('daysBetween garbage is null', L.daysBetween('soon', '2026-11-02'), null);
check('age adds days since the export', L.ageToday({ daysOnLot: 40 }, '2026-11-20', '2026-11-27'), 47);
check('age on export day is the export age', L.ageToday({ daysOnLot: 40 }, '2026-11-27', '2026-11-27'), 40);
check('export dated in the future adds nothing', L.ageToday({ daysOnLot: 40 }, '2026-11-30', '2026-11-27'), 40);
check('missing Age stays null, never 0', L.ageToday({ daysOnLot: null }, '2026-11-20', '2026-11-27'), null);
check('no export date: export age as is', L.ageToday({ daysOnLot: 12 }, null, '2026-11-27'), 12);

// ---- families ----
const fam = m => L.family({ model: m });
check('RAV4 trim -> RAV4', fam('RAV4 XLE Premium'), 'RAV4');
check('RAV4 Hybrid -> RAV4', fam('RAV4 Hybrid XSE'), 'RAV4');
check('Grand Highlander is its own family', fam('Grand Highlander Hybrid Limited'), 'Grand Highlander');
check('Highlander', fam('Highlander XLE'), 'Highlander');
check('Corolla Cross beats Corolla', fam('Corolla Cross LE'), 'Corolla Cross');
check('CR-V Hybrid -> CR-V', fam('CR-V Hybrid Sport-L'), 'CR-V');
check('Q4 e-tron beats Q4 alone', fam('Q4 e-tron Premium'), 'Q4 e-tron');
check('Q8 e-tron beats Q8', fam('Q8 e-tron Prestige'), 'Q8 e-tron');
check('Q5 is not SQ5', fam('SQ5 Premium Plus'), 'SQ5');
check('case-insensitive (KIA SOUL style exports)', fam('SOUL GT-Line'), 'Soul');
check('unknown used make falls back to first word', fam('Wrangler Unlimited Sport'), 'Wrangler');
check('empty model -> Other', fam(''), 'Other');
check('trim is what follows the family', L.trim({ model: 'Grand Highlander Hybrid Limited' }), 'Hybrid Limited');

// ---- bands ----
check('band 59 fresh', L.ageBand(59), 'fresh');
check('band 60 warn', L.ageBand(60), 'warn');
check('band 90 alert', L.ageBand(90), 'alert');
check('band null unknown', L.ageBand(null), 'unknown');

// ---- sort + filter on a realistic store blob ----
const inv = {
  store: 'Toyota Baytown', generated: '2026-11-25',
  units: [
    { stock: 'T100', vin: 'JTM1', year: 2026, make: 'Toyota', model: 'RAV4 XLE', condition: 'new', color: 'Blueprint', daysOnLot: 12 },
    { stock: 'T101', vin: 'JTM2', year: 2026, make: 'Toyota', model: 'RAV4 Hybrid XLE', condition: 'new', color: 'Ice Cap', daysOnLot: 133 },
    { stock: 'T102', vin: 'JTM3', year: 2025, make: 'Toyota', model: 'RAV4 LE', condition: 'new', color: 'Ice Cap', daysOnLot: 45 },
    { stock: 'T103', vin: 'JTM4', year: 2026, make: 'Toyota', model: 'RAV4 XLE', condition: 'new', color: 'Blueprint', daysOnLot: null },
    { stock: 'T104', vin: 'JTM5', year: 2026, make: 'Toyota', model: 'Grand Highlander XLE', condition: 'new', color: 'Ice Cap', daysOnLot: 200 },
    { stock: 'U200', vin: 'JTM6', year: 2021, make: 'Toyota', model: 'RAV4 XLE', condition: 'cpo', color: 'Silver', daysOnLot: 80 },
    { stock: 'U201', vin: '1C4X', year: 2018, make: 'Jeep', model: 'Wrangler Unlimited Sport', condition: 'used', color: 'Black', daysOnLot: 30 },
  ],
};
const P = L.prepare(inv, '2026-11-27');
const stocks = a => a.map(u => u.stock);

check('ages carry the 2 days since export', P.units.map(u => u._age), [14, 135, 47, null, 202, 82, 32]);
check('new RAV4s oldest first, no-age last', stocks(L.filter(P.units, { condition: 'new', family: 'RAV4' })), ['T101', 'T102', 'T100', 'T103']);
check('Grand Highlander never lands in a RAV4 list', L.filter(P.units, { condition: 'all', family: 'RAV4' }).some(u => u.stock === 'T104'), false);
check('used includes CPO', stocks(L.filter(P.units, { condition: 'used' })), ['U200', 'U201']);
check('refine words in any order', stocks(L.filter(P.units, { condition: 'new', family: 'RAV4', query: 'xle hybrid' })), ['T101']);
check('color filter, oldest first', stocks(L.filter(P.units, { condition: 'new', family: 'RAV4', color: 'ice cap' })), ['T102', 'T101'].reverse());
check('stock # search', stocks(L.filter(P.units, { condition: 'all', query: 'u201' })), ['U201']);
check('VIN fragment search', stocks(L.filter(P.units, { condition: 'all', query: 'jtm3' })), ['T102']);
check('ties: older model year first', stocks([{ stock: 'B', year: 2026, _age: 10 }, { stock: 'A', year: 2025, _age: 10 }].sort(L.byOldest)), ['A', 'B']);

const fams = L.families(P.units, 'new');
check('family chips, most stocked first, with oldest age', fams, [
  { family: 'RAV4', count: 4, oldest: 135 }, { family: 'Grand Highlander', count: 1, oldest: 202 },
]);
check('summary ignores unknown ages', L.summary(L.filter(P.units, { condition: 'new', family: 'RAV4' })), { count: 4, oldest: 135, avg: 65, aged: 1 });
check('color chips by count', L.colors(L.filter(P.units, { condition: 'new', family: 'RAV4' })), [{ color: 'Blueprint', count: 2 }, { color: 'Ice Cap', count: 2 }]);
check('empty / null inventory is safe', L.prepare(null, '2026-11-27').units, []);

// ---- v1.1: trims and search, from the 11/28 exports of all five stores ----
const tp = (model, year, make) => L.trimParts({ model, year: year || 2026, make: make || '' });
check('Hybrid moves out of the trim', tp('CR-V Hybrid Sport-L'), { power: 'Hybrid', drive: '', base: 'Sport-L' });
check('trailing Hybrid too', tp('CR-V Sport Touring Hybrid').base, 'Sport Touring');
check('Plug-In (capital I, as vAuto writes it)', tp('RAV4 Plug-In Hybrid XSE').power, 'Plug-in Hybrid');
check('2026 RAV4 with no word is a hybrid', tp('RAV4 LE', 2026).power, 'Hybrid');
check('2025 RAV4 with no word is gas', tp('RAV4 LE', 2025).power, 'Gas');
check('Camry 2025+ hybrid', tp('Camry SE', 2026).power, 'Hybrid');
check('Prius is hybrid', tp('Prius XLE').power, 'Hybrid');
check('drive word is not the trim', tp('Pilot TrailSport AWD'), { power: 'Gas', drive: 'AWD', base: 'TrailSport' });
check('Audi quattro + engine code stripped', tp('Q5 2.0T Premium Plus quattro', 2026, 'Audi').base, 'Premium Plus');
check('Audi 55 stripped', tp('Q7 55 Premium Plus quattro', 2026, 'Audi').base, 'Premium Plus');
check('Audi A8 L keeps its L', tp('A8 L 55 quattro', 2026, 'Audi').base, 'L');
check('Audi FrontTrak is drive', tp('A3 2.0T FrontTrak', 2026, 'Audi').drive, 'FRONTTRAK');
check('no trim given says so', tp('A5 quattro', 2026, 'Audi').base, 'Trim not listed');
check('a literal Base stays Base', tp('Prelude Base').base, 'Base');
check('"Si Base" is a Si', tp('Civic Si Base').base, 'Si');
check('SQ6 e-tron is its own model and electric', [L.family({ model: 'SQ6 e-tron Prestige quattro' }), tp('SQ6 e-tron Prestige quattro', 2026, 'Audi').power], ['SQ6 e-tron', 'Electric']);
check('A6 Sportback e-tron is not a gas A6', [L.family({ model: 'A6 Sportback e-tron Premium quattro' }), tp('A6 Sportback e-tron Premium quattro', 2026, 'Audi').power], ['A6 Sportback e-tron', 'Electric']);
check('"RS 3" is the RS3', [L.family({ model: 'RS 3 2.5T quattro' }), L.trim({ model: 'RS 3 2.5T quattro' })], ['RS3', '2.5T quattro']);

const T = L.prepare({ generated: '2026-11-28', units: [
  { stock: 'A', make: 'Toyota', year: 2026, model: 'Tacoma TRD Off-Road', condition: 'new', daysOnLot: 10 },
  { stock: 'B', make: 'Toyota', year: 2026, model: 'Tacoma Hybrid TRD Off Road', condition: 'new', daysOnLot: 50 },
  { stock: 'C', make: 'Honda', year: 2026, model: 'Ridgeline TrailSport', condition: 'new', daysOnLot: 5, body: 'Crew Cab Pickup' },
  { stock: 'D', make: 'Honda', year: 2026, model: 'Ridgeline TrailSport+', condition: 'new', daysOnLot: 7 },
  { stock: 'E', make: 'Audi', year: 2026, model: 'Q3 S Line quattro', condition: 'new', daysOnLot: 1 },
  { stock: 'F', make: 'Audi', year: 2026, model: 'Q3 S line quattro', condition: 'new', daysOnLot: 2 },
  { stock: 'G', make: 'Audi', year: 2026, model: 'Q3 S line quattro', condition: 'new', daysOnLot: 3 },
] }, '2026-11-28');
const trimsOf = fam => L.trims(L.filter(T.units, { family: fam })).map(t => t.label + ' ' + t.count);
check('Off-Road and Off Road are one trim', trimsOf('Tacoma'), ['TRD Off-Road 2']);
check('TrailSport and TrailSport+ stay apart', trimsOf('Ridgeline'), ['TrailSport 1', 'TrailSport+ 1']);
check('S Line / S line merge, most common spelling shown', trimsOf('Q3'), ['S line 3']);
check('powertrain chips', L.powers(L.filter(T.units, { family: 'Tacoma' })), [{ power: 'Gas', count: 1 }, { power: 'Hybrid', count: 1 }]);
check('trim filter picks exactly one', stocks(L.filter(T.units, { family: 'Ridgeline', trim: 'Ridgeline|trailsport plus' })), ['D']);

const H = L.prepare({ generated: '2026-11-28', units: [
  ['1', 'CR-V Hybrid Sport-L'], ['2', 'CR-V Hybrid Sport Touring'], ['3', 'CR-V EX-L'], ['4', 'CR-V Hybrid Sport'],
  ['5', 'Passport TrailSport Elite'], ['6', 'Passport TrailSport'], ['7', 'Odyssey EX-L'], ['8', 'Civic Sport'],
].map(([s, m], i) => ({ stock: 'TB09950' + s, vin: 'X' + s, make: 'Honda', year: 2026, model: m, vehicle: '2026 Honda ' + m,
  condition: 'new', daysOnLot: 10 + i, body: /Odyssey/.test(m) ? 'Passenger Van' : 'Sport Utility' })) }, '2026-11-28');
const q = s => stocks(L.filter(H.units, { query: s })).sort();
check('"sport" = the word Sport only (no Passport, TrailSport, body type)', q('sport'), ['TB099501', 'TB099502', 'TB099504', 'TB099508']);
check('"sport l" is Sport-L, not EX-L', q('sport l'), ['TB099501']);
check('"sport-l" the same', q('sport-l'), ['TB099501']);
check('"trailsport" finds both TrailSports', q('trailsport'), ['TB099505', 'TB099506']);
check('"pass" (typing) finds Passports, not the Odyssey "Passenger Van"', q('pass'), ['TB099505', 'TB099506']);
check('digits match anywhere in stock #', q('9503'), ['TB099503']);
const K = L.prepare({ generated: '2026-11-28', units: [
  { stock: 'K1', make: 'Kia', model: 'Sportage LX', condition: 'new', daysOnLot: 3 },
  { stock: 'U1', make: 'Jeep', model: 'Wrangler Sport', condition: 'used', daysOnLot: 3 },
] }, '2026-11-28');
check('Kia "sport" still finds Sportage when a used car says Sport', stocks(L.filter(K.units, { condition: 'new', query: 'sport' })), ['K1']);

// ---- v1.2: the sold log (11/30: 61 cars vAuto still listed were already in it) ----
const SL = L.soldMap({ units: [
  { vin: 'VINSOLD0000000001', stock: 'S1', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-28T19:55' },
  { vin: 'VINPEND0000000002', stock: 'S2', status: 'pending', statusText: 'Pending Finance', soldDate: '2026-11-27T10:00' },
  { vin: 'VINORDR0000000003', stock: 'S3', status: 'onorder', statusText: 'On Order', soldDate: '2026-11-20T09:00' },
  { vin: null, stock: 'NOVIN4', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-21T09:00' },
  { vin: 'OTHERSTOREVIN0005', stock: 'P4941', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-22T09:00' },
] });
check('sold log through = latest sale', SL.through, '2026-11-28T19:55');
const SI = L.prepare({ generated: '2026-11-30', units: [
  { vin: 'vinsold0000000001', stock: 'X', model: 'Camry XSE', condition: 'new', daysOnLot: 40 },   // VIN case differs
  { vin: 'VINPEND0000000002', stock: 'S2', model: 'Camry SE', condition: 'new', daysOnLot: 30 },
  { vin: 'VINORDR0000000003', stock: 'S3', model: 'Camry SE', condition: 'new', daysOnLot: 20 },
  { vin: 'FREE0000000000004', stock: 'S4', model: 'Camry SE', condition: 'new', daysOnLot: 10 },
  { vin: null, stock: 'novin4', model: 'Camry LE', condition: 'new', daysOnLot: 5 },
  { vin: 'MYVIN000000000006', stock: 'P4941', model: 'Camry LE', condition: 'new', daysOnLot: 50 },  // same stock #, different car
] }, '2026-11-30', SL);
check('availability per car', SI.units.map(u => u._avail), ['sold', 'pending', 'onorder', 'available', 'sold', 'available']);
check('a stock # match never overrides two different VINs', SI.units[5]._sold, null);
check('hideSold keeps available + pending, drops sold + on order', stocks(L.filter(SI.units, { hideSold: true })).sort(), ['P4941', 'S2', 'S4']);
check('no sold log: everything available, as before', L.prepare({ units: [{ vin: 'A', model: 'x' }] }, '2026-11-30').units[0]._avail, 'available');
const LA = require('fs').readFileSync(path.join(__dirname, '..', 'lotage', 'index.html'), 'utf8');
check('Lot Age gives "Show first" only to a car with no deal on it', /findIndex\(u => u\._age !== null && u\._avail === 'available'\)/.test(LA), true);
check('Lot Age never lists sold / on-order cars', /_avail !== 'sold' && u\._avail !== 'onorder'/.test(LA), true);
const CC = require('fs').readFileSync(path.join(__dirname, '..', 'carcheck', 'index.html'), 'utf8');
check('Car Check: no British spellings', /\b(colour|grey|favourite|centre|organis|recognis|cancelled|labelled)/i.test(CC), false);

// ---- v1.3: the store deal log (Gil 11/30: on the sheet = sold, unless Backed Out) ----
check('Backed Out spellings', ['B.O', 'b.o.', 'BO', 'Backed Out', 'backed-out'].map(L.isBackedOut), [true, true, true, true, true]);
check('everything else is not backed out', ['C.O', 'RTB', 'RECAPPED', 'LOCATE', 'COX', 'NTS / DLR TRDE', '', null].map(L.isBackedOut), [false, false, false, false, false, false, false, false]);
const DM = L.dealMap({ units: [
  { store: '24399', stock: 'TE042989', status: 'RTB', dealDate: '2026-11-25' },
  { store: '24399', stock: 'P2802', status: 'B.O', dealDate: '2026-11-10' },
  { store: '24399', stock: 'RESOLD1', status: 'B.O', dealDate: '2026-11-05' },
  { store: '24399', stock: 'RESOLD1', status: 'RTB', dealDate: '2026-11-20' },     // backed out, then sold again: latest wins
  { store: '24399', stock: 'PENDSOLD', status: '', dealDate: '2026-11-12' },        // blank status = sold
  { store: '21135', stock: 'T2054741', status: 'RECAPPED', dealDate: '2026-11-06' }, // Audi logs the VIN's last 8
  { store: '6191', stock: 'TE042989', status: 'RTB', dealDate: '2026-11-25' },      // same stock #, other store
] });
check('deal log through', DM.through, '2026-11-25');
const DU = (units, id, sold) => L.prepare({ units }, '2026-11-30', sold || null, DM, id).units.map(u => u._avail);
check('on the deal log = sold; B.O = available; re-sold after B.O = sold; blank status = sold',
  DU([{ stock: 'TE042989', vin: 'A1' }, { stock: 'P2802', vin: 'A2' }, { stock: 'RESOLD1', vin: 'A3' }, { stock: 'PENDSOLD', vin: 'A4' }, { stock: 'FREE', vin: 'A5' }], '24399'),
  ['sold', 'available', 'sold', 'sold', 'available']);
check('Audi: matched by the VIN\'s last 8', DU([{ stock: '240057', vin: 'WA1ABCFJXVT2054741' }], '21135'), ['sold']);
check('deal log is per store (same stock # at Honda Baytown is its own deal)', DU([{ stock: 'TE042989', vin: 'B1' }], '6190'), ['available']);
check('no store id: the deal log is not applied', DU([{ stock: 'TE042989', vin: 'A1' }], undefined), ['available']);
const SLP = L.soldMap({ units: [{ vin: 'A6', stock: 'X', status: 'pending', soldDate: '2026-11-27T10:00' }, { vin: 'A7', stock: 'Y', status: 'onorder', soldDate: '2026-11-27T10:00' }] });
check('deal log beats Pending Finance; On Order stays On Order', DU([{ stock: 'TE042989', vin: 'A6' }, { stock: 'TE042989', vin: 'A7' }], '24399', SLP), ['sold', 'onorder']);
// (12/22, Gil) vAuto's In-Transit tag: still available ("Shows Available but in transit check with the desk"), flagged
const TRU = L.prepare({ units: [
  { stock: 'IT1', vin: 'T1', inTransit: true, daysOnLot: 12 }, { stock: 'IT3', vin: 'T3', inTransit: true, daysOnLot: 222 },
  { stock: 'TE042989', vin: 'T5', inTransit: true, daysOnLot: 5 }, { stock: 'FREE', vin: 'T7', daysOnLot: 5 },
] }, '2026-11-30', null, DM, '24399').units;
check('in transit: tagged cars stay available (any age) and carry _inTransit; a deal still wins; untagged cars carry none',
  TRU.map(u => u._avail + (u._inTransit ? '/transit' : '')), ['available/transit', 'available/transit', 'sold/transit', 'available']);
check('Lot Age hides cars sold on the deal log', L.filter(L.prepare({ units: [{ stock: 'TE042989', model: 'Civic Sport' }, { stock: 'FREE', model: 'Civic Sport' }] }, '2026-11-30', null, DM, '24399').units, { hideSold: true }).map(u => u.stock), ['FREE']);

// ---- v1.4: which store's cars can be offered (Gil 11/30) ----
const CO = (a, b, k) => L.canOffer(a, b, k);
check('used: Baytown stores share', [CO('6191', '6190', 'used'), CO('6191', '6189', 'used'), CO('6190', '6189', 'cpo'), CO('6189', '6191', 'used')], [true, true, true, true]);
check('used: Lafayette stores are each their own', [CO('24399', '21135', 'used'), CO('21135', '24399', 'used'), CO('24399', '6191', 'used'), CO('6191', '24399', 'used'), CO('6191', '21135', 'used')], [false, false, false, false, false]);
check('used: a store can always offer its own', [CO('24399', '24399', 'used'), CO('21135', '21135', 'used')], [true, true]);
check('new: never shared, same store only', [CO('6191', '6190', 'new'), CO('6189', '6191', 'new'), CO('24399', '21135', 'new'), CO('6191', '6191', 'new')], [false, false, false, true]);
check('unknown store: nothing offered by the rule', [CO(null, '6191', 'used'), CO('6191', undefined, 'used')], [false, false]);

// ---- 12/1: a sold record that names its store (emailed report, no VIN) matches only that store ----
const SS = L.soldMap({ units: [
  { vin: null, stock: 'P4941', store: '6191', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-28T19:20' },
  { vin: null, stock: 'DUP1', store: '6189', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-20T10:00' },
  { vin: null, stock: 'DUP1', store: '6190', status: 'pending', statusText: 'Pending Finance', soldDate: '2026-11-25T10:00' },
] });
const SA = (u, id) => L.prepare({ units: [u] }, '2026-12-01', SS, null, id).units[0]._avail;
check('store-named record: matches at its store', SA({ stock: 'P4941', vin: '3CZRZ1H30VM711830' }, '6191'), 'sold');
check('store-named record: not at another store', SA({ stock: 'P4941', vin: 'OTHER' }, '6190'), 'available');
check('same stock # at two stores: each store gets its own record', [SA({ stock: 'DUP1' }, '6189'), SA({ stock: 'DUP1' }, '6190'), SA({ stock: 'DUP1' }, '24399')], ['sold', 'pending', 'available']);

// ---- 12/3: drivetrain (vAuto's "Drivetrain Type", else what the name says, else nothing) ----
const DV = (u) => L.prepare({ units: [u] }, '2026-12-03').units[0]._drive;
check('drivetrain: the report\'s column', [DV({ vehicle: '2026 Toyota RAV4 LE', drive: 'FWD' }), DV({ vehicle: '2026 Toyota Tacoma TRD Off-Road', drive: '4WD' })], ['FWD', '4WD']);
check('drivetrain: the column wins over the name', DV({ vehicle: '2027 Audi Q5 2.0T quattro', drive: 'RWD' }), 'RWD');
check('drivetrain: no column -> the name ("quattro", "SH-AWD"), else nothing (never a guess)',
  [DV({ vehicle: '2027 Audi Q5 2.0T quattro' }), DV({ vehicle: '2026 Acura RDX Technology Package SH-AWD' }), DV({ vehicle: '2026 Toyota RAV4 LE' })], ['AWD', 'AWD', null]);
const DRU = L.prepare({ units: [
  { vehicle: '2026 Toyota RAV4 LE', model: 'RAV4 LE', drive: 'FWD', stock: 'R1' }, { vehicle: '2026 Toyota RAV4 XLE', model: 'RAV4 XLE', drive: 'AWD', stock: 'R2' },
  { vehicle: '2026 Toyota RAV4 XLE', model: 'RAV4 XLE', drive: 'AWD', stock: 'R3' }, { vehicle: '2026 Toyota RAV4 LE', model: 'RAV4 LE', stock: 'R4' },
] }, '2026-12-03').units;
check('drivetrain chips: what the list has, AWD first; cars with none get no chip', L.drives(DRU), [{ drive: 'AWD', count: 2 }, { drive: 'FWD', count: 1 }]);
check('drivetrain filter', L.filter(DRU, { drive: 'AWD' }).map(u => u.stock).sort(), ['R2', 'R3']);
check('searching "awd" finds the AWD cars', L.filter(DRU, { query: 'awd' }).map(u => u.stock).sort(), ['R2', 'R3']);

// ---- (12/11, Gil) engine and transmission settle hybrid vs gas when the name does not ----
const PW = L.prepare({ generated: '2026-12-11', units: [
  { stock: 'E1', vehicle: '2025 Lexus ES 300h Luxury', year: 2025, make: 'Lexus', model: 'ES 300h Luxury', engine: '2.5L I4 DOHC 16V VVT', transmission: 'eCVT', daysOnLot: 132 },
  { stock: 'E2', vehicle: '2026 Honda Prelude Base', year: 2026, make: 'Honda', model: 'Prelude Base', engine: '2.0L I4 Atkinson Cycle 16V DOHC', transmission: 'eCVT', daysOnLot: 5 },
  { stock: 'E3', vehicle: '2026 Toyota Sequoia 1794 Edition', year: 2026, make: 'Toyota', model: 'Sequoia 1794 Edition', engine: 'V6 Hybrid', transmission: '10-Speed Automatic', daysOnLot: 9 },
  { stock: 'E4', vehicle: '2026 Toyota C-HR SE', year: 2026, make: 'Toyota', model: 'C-HR SE', engine: 'Electric Motor', transmission: '1-Speed Automatic', daysOnLot: 3 },
  { stock: 'E5', vehicle: '2024 Lexus RX 450h+ Luxury', year: 2024, make: 'Lexus', model: 'RX 450h+ Luxury', engine: '2.5L I4', transmission: 'eCVT', daysOnLot: 40 },
  { stock: 'E6', vehicle: '2024 Lexus TX 350', year: 2024, make: 'Lexus', model: 'TX 350', engine: '2.4L I4 Turbocharged', transmission: '8-Speed Automatic', daysOnLot: 36 },
  { stock: 'E7', vehicle: '2026 Honda CR-V EX', year: 2026, make: 'Honda', model: 'CR-V EX', engine: '1.5L I4 Turbocharged', transmission: 'CVT', daysOnLot: 20 },
  { stock: 'E8', vehicle: '2026 Honda CR-V Hybrid Sport', year: 2026, make: 'Honda', model: 'CR-V Hybrid Sport', engine: null, transmission: null, daysOnLot: 20 },
] }, '2026-12-11').units;
const PWOF = Object.fromEntries(PW.map(u => [u.stock, u._power]));
check('engine/transmission: ES 300h (eCVT), Prelude (eCVT), Sequoia ("V6 Hybrid") are hybrids; C-HR "Electric Motor" is electric; RX 450h+ is the plug-in',
  [PWOF.E1, PWOF.E2, PWOF.E3, PWOF.E4, PWOF.E5], ['Hybrid', 'Hybrid', 'Hybrid', 'Electric', 'Plug-in Hybrid']);
check('a plain CVT or a turbo stays gas; the name still decides with no engine on record', [PWOF.E6, PWOF.E7, PWOF.E8], ['Gas', 'Gas', 'Hybrid']);

// ---- stores match the Data Tool ----
const fs = require('fs');
const dt = fs.readFileSync(path.join(__dirname, '..', 'datatool', 'index.html'), 'utf8');
const m = dt.match(/const ID2LABEL=(\{[^}]*\})/);
check('store list matches the Data Tool ID2LABEL', m ? Object.fromEntries(L.STORES.map(s => [s.id, s.label])) : 'not found', m ? JSON.parse(m[1]) : 'x');

// ---- American spelling in customer-visible text ----
const html = fs.readFileSync(path.join(__dirname, '..', 'lotage', 'index.html'), 'utf8');
check('no British spellings in the app', /\b(colour|grey|favourite|centre|organis|recognis|cancelled|labelled)/i.test(html), false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
