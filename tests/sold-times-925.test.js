#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('sold-times-925.test.js');
process.env.TZ = 'America/Chicago';   // the store's clock: Sunday 12/13 is a closed day, Monday's times
// (v9.7.925) THE CAR ON THE LEAD SOLD, THE ONE WE OFFER INSTEAD IS HERE: THE INVITATION NAMES TWO REAL TIMES. Kia Baytown lead
// 3129550094 (log450, Sunday 12/13, the store closed): the first reach-out told them the Telluride LX sold and offered another in
// Panthera Metal, and the VISIT DECISION asked for two times "taken from the SUGGESTED APPOINTMENT TIMES" -- but a sold vehicle kept
// those times out of the prompt (the appointment chain's gate, and the sold SITUATION line "do not offer appointment times for a
// vehicle that no longer exists"), and the first-human-touch light ask said "no times". The draft wrote "We're open Monday at 9 AM",
// the opening hour. Owner, 12/13: "Build 925 with the two Monday times".
//   The SOLD pivot keeps the alternative it leads with on the lead (d._lpSoldPivotInStock) only when this grab's inventory shows it
//   and it is not in transit; the payload carries it. With it, the first reach-out and the agent's Add Appt chip get the SUGGESTED
//   APPOINTMENT TIMES, the sold SITUATION line says the times are for the one we offer, and the light ask stands down. A stale
//   snapshot, an alternative in transit, a follow-up without the chip, an appointment already set: no times, as before.
// Runs the real sold filter, populateFromData and buildUserPrompt. Placeholder data only.
//
// Usage: node tests/sold-times-925.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: sold-times-925.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const NOW = CT(2026, 12, 13, 10, 30);   // Sunday: the store is closed
const MARK = '[12/13/2026 10:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const BOT = { ms: NOW - 600000, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride.' };
const HUMAN = { ms: NOW - 300000, title: 'Outbound Text', body: 'By: Agent Name\nHi Test, the Telluride LX you asked about has sold; we have another LX in Panthera Metal.' };
const U = (dealer, make, model, color, price, stock, vin) => ({ vehicle: '2027 ' + make + ' ' + model, year: 2027, make, model, color, interior: 'Black Cloth', condition: 'new', class: 'SUV',
  drive: 'FWD', stock: stock, stockNum: stock, vin: vin || '', price, daysOnLot: 5 });
const KIA = [U('6190', 'Kia', 'Telluride LX', 'Glacial White Pearl', 40565, 'K0001'), U('6190', 'Kia', 'Telluride LX', 'Panthera Metal', 41070, 'K0002'),
  U('6190', 'Kia', 'Telluride S', 'Ebony Black', 46465, 'K0003'), U('6190', 'Kia', 'Telluride EX', 'Black Jade Green', 47080, 'K0004')];
// Toyota: the only comparable is a new unit allocated by VIN with no stock number yet -- in transit
const TOY = [U('6189', 'Toyota', 'Highlander LE', 'Celestial Silver', 42000, 'T0001'), U('6189', 'Toyota', 'Highlander LE', 'Midnight Black', 42300, '', 'TESTVIN0000000001')];
const AUDI = [U('21135', 'Audi', 'Q5 Premium', 'Mythos Black', 48000, 'K0007'), U('21135', 'Audi', 'Q5 Premium', 'Glacier White', 48500, 'K0008')];
const SOLD_LOG = [{ stock: 'K0001', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-09T09:35', store: '6190' }, { stock: 'T0001', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-10T09:35', store: '6189' },
  { stock: 'K0007', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-20T10:00', store: '21135' }];
const LEAD = (x) => Object.assign({ autoLeadId: 'TEST025A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Kia Telluride LX', condition: 'New',
  stockNum: 'K0001', vin: '', _pdStatus: 'A', _pdUnitStock: 'K0001', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Facebook', convState: 'first-touch', leadAgeDays: 0,
  hasOutbound: true, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345', relationshipSignals: { unansweredQuestions: [] },
  history: MARK, conversationBrief: MARK, context: '', outboundSends: [BOT] }, x || {});
const TOYLEAD = (x) => LEAD(Object.assign({ vehicle: '2027 Toyota Highlander LE', stockNum: 'T0001', _pdUnitStock: 'T0001', dealerId: '6189', store: 'Community Toyota Baytown' }, x || {}));
const ALT = '2027 Kia Telluride LX (Panthera Metal)';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  vm.runInContext('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => vm.runInContext(e, sb);
  const fn = (name) => { try { return run(name); } catch (e) { return null; } };
  sb.__KIA = KIA; sb.__TOY = TOY; sb.__AUDI = AUDI; sb.__SOLD = SOLD_LOG;
  run('_lpSoldFeeds.sold = { units: globalThis.__SOLD }; _lpSoldFeeds.deal = { units: [] };'
    + '["6190", "6189", "21135"].forEach(function (id) { _lpValueFactCache[id] = { invRaw: { units: id === "6190" ? globalThis.__KIA : id === "6189" ? globalThis.__TOY : globalThis.__AUDI, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; _lpApplySoldFilter(id); });');
  // o.chip: the agent pressed Add Appt Ask on this lead; o.stale: the inventory in hand predates this grab's request
  const built = (d, o) => { o = o || {}; const logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {};
    try { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = ' + JSON.stringify(o.chip ? d.autoLeadId : '') + '; window._lpAddApptAt = 0; window._lpGrabStartedAt = 0;'
        + '_lpValueFactCache["' + d.dealerId + '"].fetchedAt = Date.now() - ' + (o.stale ? 0 : 5000) + '; _lpValueFactCache["' + d.dealerId + '"].invSettledAt = Date.now() - 1000;');
      sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
      const pl = panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') });
      const p = String(sb.__lp.buildUserPrompt(pl));
      return { p, pl, logs, opts: p.split('\n').filter(l => /^Option: /.test(l)) }; } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const vOf = (x) => (x && x.vehicle) || null;
  const OLD_SIT = /SITUATION: The vehicle they inquired about has sold\. Pivot to comparable alternatives — do not offer appointment times for a vehicle that no longer exists\./;
  const NEW_SIT = /SITUATION: The vehicle they inquired about has sold\. Pivot to comparable alternatives — the appointment times in this prompt are to come see the one we offer instead \(2027 Kia Telluride LX \(Panthera Metal\)\), never the one that sold\./;

  console.log(' 1. lead 3129550094 shape (log450): Sunday, the store closed, the first reach-out, only the assistant has written, the alternative in this grab\'s inventory:');
  const L1 = LEAD(), a = built(L1);
  check('the pivot keeps the alternative it leads with on the lead, and the generation payload carries it', () =>
    [vOf(L1._lpSoldPivotInStock), vOf(a.pl._lpSoldPivotInStock), a.logs.some(l => l.indexOf('[LP SOLD PIVOT DIAG] the alternative it leads with, "' + ALT + '", is in this grab\'s inventory') === 0)], [ALT, ALT, true]);
  check('SUGGESTED APPOINTMENT TIMES: two Monday times, neither the opening hour', () =>
    [a.opts.length, a.opts.every(o => /^Option: \d{1,2}:\d{2} [AP]M Monday, December 14$/.test(o)), a.opts.some(o => /^Option: 9:00 AM\b/.test(o))], [2, true, false]);
  check('the next-day timing line says the pair once, with its day', () => /^- The times, said once with their day: \d{1,2}:\d{2} [AP]M or \d{1,2}:\d{2} [AP]M tomorrow \(Monday, December 14\)\.$/m.test(a.p), true);
  check('no light ask and no "times withheld" -- the first reach-out\'s two times own the close', () =>
    [/LIGHT ASK, NO TIMES/.test(a.p), /APPOINTMENT TIMES WITHHELD/.test(a.p), /^VISIT DECISION FOR THIS MESSAGE: this is our first reach-out on this lead/m.test(a.p)], [false, false, true]);
  check('the sold SITUATION line says the times are for the one we offer, never the one that sold', () => [NEW_SIT.test(a.p), OLD_SIT.test(a.p)], [true, false]);
  check('it still says the car sold and pivots: VEHICLE STATUS: SOLD and PIVOT TO THESE, the alternative first', () =>
    [/🔴 VEHICLE STATUS: SOLD — this specific unit is no longer available/.test(a.p), /PIVOT TO THESE[^\n]*2027 Kia Telluride LX \(Panthera Metal\); /.test(a.p)], [true, true]);
  const TB = 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride. Would Monday at 10:00 AM or Monday at 2:00 PM work for you?';
  const sp = built(LEAD({ lastSubstantiveOutboundMsg: TB, lastOutboundMsg: TB, outboundSends: [Object.assign({}, BOT, { body: TB })] }));
  check('the assistant already named times: the two times still print, as on a first touch with the car here (not "times withheld")', () =>
    [sp.opts.length, /APPOINTMENT TIMES WITHHELD/.test(sp.p)], [2, false]);
  check('the diagnostics say why the times are in', () =>
    [a.logs.some(l => /^\[LP TIMES DIAG\] the car on the lead sold; the one we offer instead \(2027 Kia Telluride LX \(Panthera Metal\)\) is in this grab's inventory and the first reach-out asks for two times/.test(l)),
     a.logs.some(l => /^\[LP FIRST-HUMAN-TOUCH DIAG\] the car on the lead sold and the one we offer instead \(2027 Kia Telluride LX \(Panthera Metal\)\) is here; the first reach-out -> two times/.test(l))], [true, true]);

  console.log(' 2. a follow-up (a person has written), with and without the agent\'s Add Appt chip:');
  const fu = built(LEAD({ outboundSends: [BOT, HUMAN] })), fuA = built(LEAD({ outboundSends: [BOT, HUMAN] }), { chip: true });
  check('without the chip: no times, and the sold SITUATION line as before', () => [fu.opts.length, OLD_SIT.test(fu.p)], [0, true]);
  check('with the chip: the two times, for the one we offer', () => [fuA.opts.length, NEW_SIT.test(fuA.p), /^VISIT DECISION FOR THIS MESSAGE: the agent asked for the appointment/m.test(fuA.p)], [2, true, true]);

  console.log(' 3. controls -- no times:');
  const st = built(LEAD(), { stale: true });
  check('the inventory in hand predates this grab: nothing kept, no times, the light ask says it sold', () =>
    [st.pl._lpSoldPivotInStock || null, st.opts.length, OLD_SIT.test(st.p), /LIGHT ASK, NO TIMES[^\n]*say once, plainly, that the one they asked about has sold and name what we have instead/.test(st.p)], [null, 0, true, true]);
  const tr = built(TOYLEAD());
  check('the alternative it leads with is in transit: nothing kept, no times', () =>
    [/PIVOT TO THESE[^\n]*Highlander LE \(Midnight Black\) \(in transit\)/.test(tr.p), tr.pl._lpSoldPivotInStock || null, tr.opts.length], [true, null, 0]);
  check('a populate where the pivot does not run (an appointment now set) clears what an earlier one kept on the same lead', () => {
    const L = LEAD(); built(L); const k1 = vOf(L._lpSoldPivotInStock); L.hasApptSet = true; built(L); return [k1, L._lpSoldPivotInStock]; }, [ALT, null]);
  const ap = built(LEAD({ hasApptSet: true }), { chip: true });
  check('an appointment is set: the sold flag\'s own rule (not disclosed in writing), no pivot, no times for the one we offer', () =>
    [/VEHICLE STATUS: no longer in active inventory — do not disclose/.test(ap.p), ap.pl._lpSoldPivotInStock || null, NEW_SIT.test(ap.p)], [true, null, false]);
  check('the decision itself: an appointment already set never takes the sold pivot\'s times, even with the chip pressed', () => {
    const h = fn('_lpSoldPivotTimesOk'); if (!h) return 'missing';
    run('window._lpAddApptLeadId = "TEST025A"; window._lpAddApptAt = 0;');
    try { const x = { autoLeadId: 'TEST025A', _lpSoldPivotInStock: { vehicle: ALT } }; const y = h(x); return [y && y.why, h(Object.assign({}, x, { hasApptSet: true }))]; }
    finally { run('window._lpAddApptLeadId = "";'); } }, ['the agent asked for the appointment', null]);
  const db = built(LEAD({ customerZip: '78701' }));   // a city ZIP past the 75-mile visit radius (the placeholder ZIP has no centroid, so it reads as local)
  check('a customer a long way off: the first reach-out\'s times are not theirs, so none here either', () => [db.opts.length, OLD_SIT.test(db.p)], [0, true]);
  const au = built(LEAD({ dealerId: '21135', store: 'Audi Lafayette', vehicle: '2026 Audi Q5 Premium', stockNum: 'K0007', _pdUnitStock: 'K0007' }));
  check('Audi Lafayette never discloses a sale: no pivot, nothing kept', () => [/PIVOT TO THESE/.test(au.p), au.pl._lpSoldPivotInStock || null, /VEHICLE STATUS: SOLD/.test(au.p)], [false, null, false]);
  const ok = built(LEAD({ stockNum: 'K0002', _pdUnitStock: 'K0002' }));
  check('(existing) the car on the lead in stock, first reach-out: two times, as before', () => [ok.opts.length, /VEHICLE STATUS: SOLD/.test(ok.p)], [2, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
