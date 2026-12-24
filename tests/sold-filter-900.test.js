#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('sold-filter-900.test.js');
// (v9.7.900) THE SOLD LOG AND THE DEAL LOG HOLD BACK SOLD CARS FROM THE STORE'S INVENTORY. Owner, 12/1: "Can you see Lead Pro
// Version 9.7.899? If so then build the update" (the update offered the same day: the extension read only its own store's
// inventory, so a car vAuto still listed after it sold could be offered; 58 such cars on 11/30, P4941 among them).
// Executes the shipped _lpPrefetchValueFacts, _lpSoldFeedsReady, _lpSoldReason and _lpApplySoldFilter with fetch stubbed.
// Placeholder data only.
//
// Usage: node tests/sold-filter-900.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: sold-filter-900.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
async function check(name, fn, want) {
  let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const settle = (ms) => new Promise(r => setTimeout(r, ms || 25));

// Honda Baytown (6191) inventory: six units
const INV = { store: 'Honda Baytown', count: 6, generated: '2026-12-01', units: [
  { stock: 'P4941', vin: '3CZRZ1H30VM711830', vehicle: '2027 Honda HR-V LX', condition: 'used' },       // sold, report record (store + stock, no VIN)
  { stock: 'TB088544', vin: '5FNYG1H8XTB088544', vehicle: '2026 Honda Passport TrailSport Elite', condition: 'new' },  // available
  { stock: 'VH303706', vin: '2HKRS3H7XVH303706', vehicle: '2027 Honda CR-V EX-L', condition: 'new' },    // sold, CSV record (VIN)
  { stock: 'TC001', vin: 'TESTVIN0000000001', vehicle: '2027 Honda Civic Sport', condition: 'new' },    // Pending Finance: stays
  { stock: 'TO002', vin: 'TESTVIN0000000002', vehicle: '2027 Honda Pilot EX-L', condition: 'new' },     // On Order: held back
  { stock: 'SAME01', vin: 'TESTVIN0000000003', vehicle: '2027 Honda Accord SE', condition: 'new' },     // same stock # sold at ANOTHER store: stays
] };
const SOLD = { store: 'Sold log', units: [
  { vin: null, stock: 'P4941', store: '6191', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-28T19:20' },
  { vin: '2HKRS3H7XVH303706', stock: 'VH303706', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-29T10:00' },
  { vin: 'TESTVIN0000000001', stock: 'TC001', status: 'pending', statusText: 'Pending Finance', soldDate: '2026-11-30T12:00' },
  { vin: null, stock: 'TO002', store: '6191', status: 'onorder', statusText: 'On Order', soldDate: '2026-11-30T17:51' },
  { vin: null, stock: 'SAME01', store: '6189', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-30T09:00' },
] };
// Honda Lafayette (24399): deal log
const INV_L = { store: 'Honda Lafayette', count: 4, units: [
  { stock: 'TE042989', vin: '19XFL2H8XTE042989', vehicle: '2026 Honda Civic Sport', condition: 'new' },  // RTB on the deal log: held back
  { stock: 'P2802', vin: '7FARS6H80TE000001', vehicle: '2026 Honda CR-V Hybrid Sport-L', condition: 'new' }, // B.O: stays
  { stock: '71542A', vin: '4T1G11AK5RU000002', vehicle: '2025 Toyota Camry SE', condition: 'used' },     // C.O: held back (status does not matter)
  { stock: 'X1', vin: 'WA1ABCFJXVT2054741', vehicle: '2026 Audi Q5', condition: 'new' },                 // VIN's last 8 on the AUDI tab, not this store: stays
] };
const DEAL = { store: 'Deal log', units: [
  { store: '24399', stock: 'TE042989', vehicle: '26 CIVIC', condition: 'new', status: 'RTB', dealDate: '2026-11-25' },
  { store: '24399', stock: 'P2802', vehicle: '26 CR-V', condition: null, status: 'B.O', dealDate: '2026-11-10' },
  { store: '24399', stock: '71542A', vehicle: '25 CAMRY', condition: null, status: 'C.O', dealDate: '2026-11-18' },
  { store: '21135', stock: 'T2054741', vehicle: '26 Q5', condition: 'new', status: 'RECAPPED', dealDate: '2026-11-06' },
] };

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const logs = []; const ol = sb.console.log; sb.console.log = (...a) => logs.push(a.join(' '));
  const urls = []; let answer = null;
  sb.__fetch = (u) => { urls.push(String(u)); const a = answer(String(u)); if (a === 'HANG') return new Promise(() => {}); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(a) }); };
  vm.runInContext('fetch = function (u, o) { return globalThis.__fetch(u, o); }; window._leadProWorkerBase = "https://p.test"; _lpValueFactCache = {};', sb);
  const reset = () => vm.runInContext('_lpValueFactCache = {}; _lpSoldFeeds = { sold: null, deal: null, soldVer: "", dealVer: "", fetchedAt: 0, inflight: null };', sb);
  const pf = (id, age) => vm.runInContext('_lpPrefetchValueFacts', sb)(id, age);
  const units = (id) => ((vm.runInContext('_lpValueFactCache[' + JSON.stringify(id) + ']', sb) || {}).inv || {}).units || [];
  const stocks = (id) => units(id).map(u => u.stock);
  const byUrl = (feeds) => (u) => { for (const [k, v] of Object.entries(feeds)) if (u.indexOf('dealer=' + k) > 0) return v; return { ok: true, valuefact: null }; };

  console.log(' 1. sold log: Delivered and On Order held back, Pending Finance stays, matching is store-aware:');
  reset(); answer = byUrl({ '6191': { ok: true, version: 'i1', inventory: INV }, soldlog: { ok: true, version: 's1', inventory: SOLD }, deallog: { ok: true, inventory: null } });
  pf('6191', 0); await settle();
  await check('Honda Baytown keeps the available, the pending and the other store\'s stock #', () => stocks('6191'), ['TB088544', 'TC001', 'SAME01']);
  await check('the unfiltered copy is kept (invRaw)', () => vm.runInContext('_lpValueFactCache["6191"].invRaw.units.length', sb), 6);
  await check('what was held back, and why', () => vm.runInContext('_lpValueFactCache["6191"].inv._lpSoldOut.map(function (o) { return o.stock + ":" + o.why.source + ":" + o.why.status; })', sb),
    ['P4941:sold log:Delivered', 'VH303706:sold log:Delivered', 'TO002:sold log:On Order']);
  await check('the sold log and the deal log are fetched once, beside the store', () => [urls.filter(u => /dealer=soldlog/.test(u)).length, urls.filter(u => /dealer=deallog/.test(u)).length], [1, 1]);
  await check('the inventory counts as this grab\'s only after the filter (fresh, settled)', () => vm.runInContext('_lpInvFreshness("6191").fresh', sb), true);
  await check('[LP SOLD FILTER DIAG] names the count and the cars', () => logs.some(l => /\[LP SOLD FILTER DIAG\] dealer 6191: 3 of 6 unit\(s\) held back as sold \(sold log 3, deal log 0\): P4941 Delivered 2026-11-28/.test(l)), true);

  console.log(' 2. deal log (Lafayette): on the sheet = sold unless Backed Out; only the store it names:');
  urls.length = 0; answer = byUrl({ '24399': { ok: true, inventory: INV_L }, soldlog: { ok: true, unchanged: true }, deallog: { ok: true, version: 'd1', inventory: DEAL } });
  vm.runInContext('_lpSoldFeeds.fetchedAt = 0;', sb);
  pf('24399', 0); await settle();
  await check('RTB and C.O held back; B.O stays; an Audi tab row does not touch Honda Lafayette', () => stocks('24399'), ['P2802', 'X1']);
  await check('a deal-log hold names the deal log and its status', () => vm.runInContext('_lpValueFactCache["24399"].inv._lpSoldOut.map(function (o) { return o.stock + ":" + o.why.source + ":" + o.why.status; })', sb), ['TE042989:deal log:RTB', '71542A:deal log:C.O']);
  await check('the sold log answered "unchanged": the copy in hand is kept and still applied to Honda Baytown', () => stocks('6191'), ['TB088544', 'TC001', 'SAME01']);
  await check('_lpIsBackedOut: "B.O", "Backed Out" yes; "C.O", "RTB", blank no', () => vm.runInContext('["B.O","Backed Out","backed-out","C.O","RTB",""].map(_lpIsBackedOut)', sb), [true, true, true, false, false, false]);

  console.log(' 3. a deal that leaves the log brings the car back; every cached store is re-filtered:');
  const SOLD2 = { units: SOLD.units.filter(r => r.stock !== 'TO002') };   // the On Order deal fell through
  urls.length = 0; answer = byUrl({ '6191': { ok: true, unchanged: true }, soldlog: { ok: true, version: 's2', inventory: SOLD2 }, deallog: { ok: true, unchanged: true } });
  vm.runInContext('_lpSoldFeeds.fetchedAt = 0;', sb);
  pf('6191', 0); await settle();
  await check('TO002 is back once the sold log no longer has it', () => stocks('6191'), ['TB088544', 'TC001', 'TO002', 'SAME01']);
  await check('since= is sent on the sold log once a version is held', () => urls.some(u => /dealer=soldlog&since=s1$/.test(u)), true);
  await check('Honda Lafayette (cached) was re-filtered too, and its holds still stand', () => stocks('24399'), ['P2802', 'X1']);

  console.log(' 4. the feeds are not fetched again inside the age limit, and a slow sold log never blocks the inventory for long:');
  urls.length = 0; answer = byUrl({ soldlog: { ok: true, inventory: SOLD }, deallog: { ok: true, inventory: DEAL } });
  vm.runInContext('_lpSoldFeedsReady("https://p.test", 60000); _lpSoldFeedsReady("https://p.test");', sb); await settle();
  await check('inside the age limit (a grab\'s minute, or the 30-minute warm) the sold feeds are not fetched again', () => urls.filter(u => /soldlog|deallog/.test(u)).length, 0);
  vm.runInContext('_lpSoldFeeds.fetchedAt = Date.now() - 120000; _lpSoldFeedsReady("https://p.test", 60000);', sb); await settle();
  await check('...and a grab (one-minute limit) fetches a two-minute-old copy again', () => urls.filter(u => /soldlog|deallog/.test(u)).length, 2);
  // The test loader's setTimeout never fires; this case needs a real timer (Chrome has one).
  const fakeST = sb.setTimeout, fakeCT = sb.clearTimeout; sb.setTimeout = (fn, ms) => setTimeout(fn, ms); sb.clearTimeout = (t) => clearTimeout(t);
  reset(); urls.length = 0; vm.runInContext('LP_SOLD_FEED_WAIT_MS = 60;', sb);
  answer = (u) => /soldlog|deallog/.test(u) ? 'HANG' : /dealer=6191/.test(u) ? { ok: true, inventory: INV } : { ok: true, valuefact: null };
  pf('6191', 0); await settle(20);
  await check('while the sold log is in flight the inventory has not "arrived" (no stock claim yet)', () => vm.runInContext('!!(_lpValueFactCache["6191"].invSettledAt)', sb), false);
  await settle(120);
  await check('after LP_SOLD_FEED_WAIT_MS it arrives unfiltered, as before 900 (the sold log is optional)', () => [stocks('6191').length, vm.runInContext('!!_lpValueFactCache["6191"].invSettledAt', sb)], [6, true]);
  await check('...and the diag says no sold log was in hand', () => logs.some(l => /dealer 6191: 0 of 6 .*\[no sold log in hand\]/.test(l)), true);
  vm.runInContext('LP_SOLD_FEED_WAIT_MS = 4000;', sb); sb.setTimeout = fakeST; sb.clearTimeout = fakeCT;

  console.log(' 5. controls:');
  reset(); answer = byUrl({ '6191': { ok: true, inventory: INV }, soldlog: { ok: true, inventory: { units: [{ stock: 'P4941' }, { stock: 'TB088544' }] } }, deallog: { ok: true, inventory: null } });
  pf('6191', 0); await settle();
  await check('records with no sold status (not a sold log) hold nothing back', () => stocks('6191').length, 6);
  reset(); answer = byUrl({ '6191': { ok: true, inventory: INV }, soldlog: { ok: true, inventory: null }, deallog: { ok: true, inventory: null } });
  pf('6191', 0); await settle();
  await check('no sold log published: the inventory is exactly as before', () => stocks('6191'), INV.units.map(u => u.stock));
  await check('stockNum still mirrors stock on every unit (the v9.7.430 normalization runs first)', () => units('6191').every(u => u.stockNum === u.stock), true);

  console.log(' 6. source:');
  await check('one choke point: the store fetch waits on _lpSoldFeedsReady, then filters', () => [/return _lpSoldFeedsReady\(base, typeof maxAgeMs === 'number' \? maxAgeMs : 1800000\)\.then\(function \(\) \{ return j; \}\);/.test(src), /if \(j !== null\) _lpApplySoldFilter\(dealerId\);/.test(src)], [true, true]);
  sb.console.log = ol;
}
// dev and commercial carry the same code for this build's regions
if (BUILDS.length >= 2) {
  const region = (t) => { const a = t.indexOf('// (v9.7.900) THE SOLD LOG AND THE DEAL LOG HOLD BACK'), b = t.indexOf('function _lpApplySoldFilter'); const c = t.indexOf('\n}\n', b); return a > 0 && c > b ? t.slice(a, c) : null; };
  const pre = (t) => { const a = t.indexOf('function _lpPrefetchValueFacts('), b = t.indexOf('\n}\n', a); return t.slice(a, b); };
  const d = fs.readFileSync(BUILDS[0], 'utf8'), c = fs.readFileSync(BUILDS[1], 'utf8');
  await check('dev === commercial: the new functions', () => region(d) !== null && region(d) === region(c), true);
  await check('dev === commercial: _lpPrefetchValueFacts', () => pre(d) === pre(c), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL threw: ' + (e && e.stack || e)); process.exit(1); });
