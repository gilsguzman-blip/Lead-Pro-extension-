#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('sold-log-922.test.js');
// (v9.7.922) THE SOLD LOG SAYS IT SOLD: TELL THEM, AND OFFER WHAT WE HAVE. Kia Baytown lead 3129550094 (12/13, Facebook): the unit on
// the lead was delivered 11/9 per the store's sold log; vAuto still listed it and VinSolutions showed it active (Status A). v9.7.918
// held it back as "not confirmed" and the customer was not told, so the draft said "I'm checking on the exact unit, since it isn't
// confirmed on our lot". Owner, 12/13: "The LX Telluride was sold according to CarCheck, but the model says it isn't confirmed.
// Should have acknowledged the sold and pivoted to other LX options." Then: "Build 922".
//   (1) NEW _lpSoldLogHold / _lpSoldLogOn: a sold-log hold on the lead's unit takes the SOLD pivot VinSolutions' sold flag takes --
//       never at Audi Lafayette, in transit, on a loyalty or lease-end lead, or on a deal-log hold; with an appointment set, the sold
//       flag's own rule (not disclosed in writing). VEHICLE ON LEAD, PRESENCE LANGUAGE, the first reach-out, the light ask and the
//       text rewrite say it sold.
//   (2) The pivot ranks against the held-back unit's price, read from the unfiltered copy: the $41,070 LX before a $58,960 Hybrid.
// Runs the real sold filter (_lpApplySoldFilter over _lpSoldFeeds), populateFromData, buildUserPrompt and _lpBuildSmsRefinePrompt.
// Placeholder data only.
//
// Usage: node tests/sold-log-922.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: sold-log-922.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const NOW = CT(2026, 12, 13, 10, 30);
const MARK = '[12/13/2026 10:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const BOT = { ms: NOW - 600000, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride.' };
const U = (dealer, model, color, price, n) => ({ vehicle: (dealer === '21135' ? '2026 Audi ' : '2027 Kia ') + model, year: dealer === '21135' ? 2026 : 2027, make: dealer === '21135' ? 'Audi' : 'Kia', model, color,
  interior: 'Black Cloth', condition: 'new', class: 'SUV', drive: 'FWD', stock: 'K000' + n, stockNum: 'K000' + n, vin: '', price, daysOnLot: 5 + n });
const KIA = [U('6190', 'Telluride LX', 'Glacial White Pearl', 40565, 1), U('6190', 'Telluride Hybrid SX Prestige', 'Glacial White Pearl', 58960, 5), U('6190', 'Telluride LX', 'Panthera Metal', 41070, 2),
  U('6190', 'Telluride S', 'Ebony Black', 46465, 3), U('6190', 'Telluride EX', 'Black Jade Green', 47080, 4), U('6190', 'Telluride LX', 'Wolf Gray', 40990, 6)];
const AUDI = [U('21135', 'Q5 Premium', 'Mythos Black', 48000, 7), U('21135', 'Q5 Premium', 'Glacier White', 48500, 8)];
const SOLD_LOG = [{ stock: 'K0001', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-09T09:35', store: '6190' }, { stock: 'K0007', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-20T10:00', store: '21135' }];
const DEAL_LOG = [{ stock: 'K0006', store: '6190', status: 'Contracted', dealDate: '2026-12-12' }];
const LEAD = (x) => Object.assign({ autoLeadId: 'TEST022A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Kia Telluride LX', condition: 'New',
  stockNum: 'K0001', vin: '', _pdStatus: 'A', _pdUnitStock: 'K0001', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Facebook', convState: 'first-touch', leadAgeDays: 0,
  hasOutbound: true, hasCustomerReply: false, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345', relationshipSignals: { unansweredQuestions: [] },
  history: MARK, conversationBrief: MARK, context: '', outboundSends: [BOT] }, x || {});
const EMAIL = 'Hi Test,\n\nThe 2027 Telluride LX you asked about has sold, but we have a 2027 Telluride LX in Panthera Metal.\n\nAgent Name';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  vm.runInContext('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => vm.runInContext(e, sb);
  const fn = (name) => { try { return run(name); } catch (e) { return null; } };
  // the real sold filter, over the unfiltered copy, as the grab does it
  sb.__KIA = KIA; sb.__AUDI = AUDI; sb.__SOLD = SOLD_LOG; sb.__DEAL = DEAL_LOG;
  run('_lpSoldFeeds.sold = { units: globalThis.__SOLD }; _lpSoldFeeds.deal = { units: globalThis.__DEAL };'
    + '["6190", "21135"].forEach(function (id) { _lpValueFactCache[id] = { invRaw: { units: id === "6190" ? globalThis.__KIA : globalThis.__AUDI, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; _lpApplySoldFilter(id); });');
  const built = (d) => { const logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {};
    try { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = ""; window._lpGrabStartedAt = 0;'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
      const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') })));
      const rw = String(run('_lpBuildSmsRefinePrompt')('Test, the 2027 Telluride LX has sold, but we have one in Panthera Metal.', EMAIL, run('lastScrapedData')));
      return { p, rw, logs }; } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const line = (p, rx) => (p.split('\n').find(l => rx.test(l)) || '');

  console.log(' 1. the sold filter holds the unit back; the hold, read (new helper):');
  const hold = fn('_lpSoldLogHold');
  check('(existing) the sold filter held back the sold LX (Delivered 2026-11-09) and the deal-log unit', () =>
    run('(_lpValueFactCache["6190"].inv._lpSoldOut || []).map(function (o) { return o.stock + " " + o.why.source; }).sort()'), ['K0001 sold log', 'K0006 deal log']);
  check('lead 3129550094 shape: the hold is the sold log\'s "Delivered" record', () => { const h = hold(LEAD()); return h && [h.source, h.status, String(h.date).slice(0, 10)]; }, ['sold log', 'Delivered', '2026-11-09']);
  check('no hold at Audi Lafayette, in transit, on a loyalty lead, on a deal-log hold, or on a unit in stock', () =>
    [hold(LEAD({ dealerId: '21135', vehicle: '2026 Audi Q5 Premium', stockNum: 'K0007', _pdUnitStock: 'K0007' })), hold(LEAD({ isInTransit: true })), hold(LEAD({ leadSource: 'Kia Loyalty' })),
     hold(LEAD({ stockNum: 'K0006', _pdUnitStock: 'K0006' })), hold(LEAD({ stockNum: 'K0002', _pdUnitStock: 'K0002' }))].map(x => x === null), [true, true, true, true, true]);

  console.log(' 2. the prompt, lead 3129550094 shape (Facebook, first touch, only the store\'s assistant has written):');
  const a = built(LEAD());
  check('VEHICLE ON LEAD says SOLD per the sold log, not "NOT confirmed available"', () =>
    [/^VEHICLE ON LEAD: 2027 Kia Telluride LX — SOLD: the store's sold log shows it delivered; the inventory listing has not caught up\./m.test(a.p), /NOT confirmed available/.test(a.p)], [true, false]);
  check('VEHICLE STATUS: SOLD -- tell them once and pivot; the scenario reads it as sold', () =>
    [/🔴 VEHICLE STATUS: SOLD — this specific unit is no longer available\. Do not work it, quote it, or re-run its numbers\. Tell the customer once, plainly, and pivot to comparable options\./.test(a.p),
     /^TASK: The specific vehicle of interest has been sold\./m.test(a.p), a.logs.some(l => /\[LP SOLD SCAN DIAG\] vehicleSold:true/.test(l))], [true, true, true]);
  check('the pivot names the other LX first, nearest the sold one\'s $40,565 -- not the $58,960 Hybrid SX Prestige', () =>
    [/PIVOT TO THESE[^\n]*?2027 Kia Telluride LX \(Panthera Metal\); 2027 Kia Telluride S \(Ebony Black\); 2027 Kia Telluride EX \(Black Jade Green\)$/m.test(a.p),
     /Hybrid SX Prestige/.test(line(a.p, /PIVOT TO THESE/)), a.logs.some(l => /\[LP SOLD PIVOT DIAG\] comparables, ranked [^\n]*near \$40565\): 2027 Kia Telluride LX \(Panthera Metal\) \$41070/.test(l))],
    [true, false, true]);
  check('PRESENCE LANGUAGE says it sold, not "presence on the lot is NOT confirmed (it may be in transit ...)"; no "offer to confirm the exact unit"', () =>
    [/^PRESENCE LANGUAGE: The vehicle on this lead has sold \(VEHICLE STATUS\)\. Never say it is here, available, or ready to see\./m.test(a.p), /presence on the lot is NOT confirmed/.test(a.p), /offer to confirm the exact unit/.test(a.p)],
    [true, false, false]);
  check('FIRST REACH-OUT: "say once, plainly, that the 2027 Kia Telluride LX has sold, then invite them to come see what we have instead"', () =>
    [/^3\. A warm invitation that follows from it: say once, plainly, that the 2027 Kia Telluride LX has sold, then invite them to come see what we have instead \(VEHICLE STATUS names it\)\./m.test(a.p),
     /its place on the lot is not confirmed/.test(a.p)], [true, false]);
  // (v9.7.925) with the alternative in this grab's inventory the first reach-out gets two times and the light ask stands down
  // (sold-times-925); it still speaks when the inventory in hand predates this grab -- that is the shape checked here.
  run('_lpValueFactCache["6190"].fetchedAt = Date.now();');
  const st = built(LEAD());
  run('_lpValueFactCache["6190"].fetchedAt = Date.now() - 5000;');
  check('FIRST HUMAN TOUCH: the light ask says it sold and names what we have, not "confirm the vehicle is here"', () =>
    [/LIGHT ASK, NO TIMES[^\n]*ask LIGHTLY: say once, plainly, that the one they asked about has sold and name what we have instead \(VEHICLE STATUS\), say when the store is open/.test(st.p),
     /confirm the vehicle is here/.test(st.p)], [true, false]);
  check('the diagnostic names the sold-log record', () => a.logs.some(l => /^\[LP SOLD LOG DIAG\] stock K0001 -- Delivered 2026-11-09 per the sold log/.test(l)), true);

  console.log(' 3. the text rewrite:');
  check('the rewrite keeps the sale and the alternative -- "THE CAR ON THE LEAD HAS SOLD", not "THE CAR IS NOT CONFIRMED HERE"', () =>
    [/━━━ THE CAR ON THE LEAD HAS SOLD ━━━\nThe 2027 Kia Telluride LX on this lead has sold\. Keep the first draft's sentence that it sold, once and plainly, and the vehicle it offers instead, as the first draft names it\./.test(a.rw),
     /THE CAR IS NOT CONFIRMED HERE/.test(a.rw)], [true, false]);

  console.log(' 4. an appointment set, and controls:');
  const ap = built(LEAD({ hasApptSet: true }));
  check('an appointment is set: the sold flag\'s own rule ("do not disclose" in writing), and the rewrite is told the car is not confirmed', () =>
    [/⚠ VEHICLE STATUS: no longer in active inventory — do not disclose\. Keep appointment confirmation neutral\./.test(ap.p), /THE CAR ON THE LEAD HAS SOLD/.test(ap.rw), /THE CAR IS NOT CONFIRMED HERE/.test(ap.rw)],
    [true, false, true]);
  const au = built(LEAD({ dealerId: '21135', store: 'Audi Lafayette', vehicle: '2026 Audi Q5 Premium', stockNum: 'K0007', _pdUnitStock: 'K0007' }));
  check('control: Audi Lafayette never discloses a sale -- no SOLD line, no sold pivot', () =>
    [/VEHICLE STATUS: SOLD/.test(au.p), /— SOLD: the store's sold log/.test(au.p), /PIVOT TO THESE/.test(au.p), /THE CAR ON THE LEAD HAS SOLD/.test(au.rw)], [false, false, false, false]);
  const dl = built(LEAD({ stockNum: 'K0006', _pdUnitStock: 'K0006' }));
  check('control: a deal-log hold (a deal in progress) stays "not confirmed", with no sold claim', () =>
    [/NOT confirmed available/.test(dl.p), /VEHICLE STATUS: SOLD/.test(dl.p), /THE CAR IS NOT CONFIRMED HERE/.test(dl.rw)], [true, false, true]);
  const ok = built(LEAD({ stockNum: 'K0002', _pdUnitStock: 'K0002', vehicle: '2027 Kia Telluride LX' }));
  check('control: the LX in stock is confirmed, with no sold line', () => [/^VEHICLE ON LEAD: 2027 Kia Telluride LX — confirmed in stock/m.test(ok.p), /VEHICLE STATUS: SOLD/.test(ok.p)], [true, false]);
  const vs = built(LEAD({ stockNum: 'K0099', _pdUnitStock: 'K0099', _pdStatus: 'I', vehicle: '2027 Kia Telluride S', inventoryWarning: true, inventoryWarningFromNotes: true }));
  check('control: VinSolutions\' own sold flag still takes the SOLD pivot, as before', () => [/🔴 VEHICLE STATUS: SOLD — this specific unit is no longer available/.test(vs.p), /PIVOT TO THESE/.test(vs.p)], [true, true]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
