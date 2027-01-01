#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('unconfirmed-times-927.test.js');
process.env.TZ = 'America/Chicago';   // the store's clock: Sunday 12/13 is a closed day, Monday 12/14 is open
// (v9.7.927) A CAR ON THE LEAD THAT IS NOT CONFIRMED ON THE LOT GETS THE TWO TIMES, TO GO OVER THEIR OPTIONS. Owner, 12/13: "Give
// unconfirmed cars the two times too as long as it's prefaced with going over options of some sort." On the first reach-out the
// VISIT DECISION asked for two times from the SUGGESTED APPOINTMENT TIMES, while the first-human-touch light ask withheld them
// ("APPOINTMENT TIMES WITHHELD ... FIRST HUMAN TOUCH asks lightly"), so none were printed. NEW _lpFirstReachUnconfirmed and
// _lpUnconfirmedReachTimes: the times print, the light ask stands down, and the invitation, the time step and the VISIT DECISION
// say the times are to come in and go over their options, never to see or drive the car. In transit, sold, a pending sale, Audi
// Lafayette, an AI Buying Signals lead and a customer past the visit radius keep their own rules. Placeholder data only.
//
// Usage: node tests/unconfirmed-times-927.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: unconfirmed-times-927.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const SUN = CT(2026, 12, 13, 12, 12), MON = CT(2026, 12, 14, 10, 30);
const U = (model, color, price, stock) => ({ vehicle: '2027 Kia ' + model, year: 2027, make: 'Kia', model, color, interior: 'Black Cloth', condition: 'new', class: 'SUV', drive: 'FWD',
  stock, stockNum: stock, vin: '', price, daysOnLot: 5 });
const KIA = [U('Telluride LX', 'Panthera Metal', 41070, 'K0002'), U('Telluride S', 'Ebony Black', 46465, 'K0003')];
// K0009 is on the lead but in neither the feed nor VinSolutions' active inventory: not confirmed on the lot. The lot holds no Telluride SX either:
// since 9.7.949 a new one of the same trim here is what the message is about (four-fixes-949).
const LEAD = (now, x) => {
  const day = new Date(now).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: '2-digit', day: '2-digit', year: 'numeric' });
  const MARK = '[' + day + ' 8:30 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
  return Object.assign({ autoLeadId: 'TEST027A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Kia Telluride SX', condition: 'New',
    stockNum: 'K0009', vin: '', _pdStatus: '', _pdUnitStock: '', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Facebook', convState: 'first-touch', leadAgeDays: 0,
    hasOutbound: true, totalNoteCount: 3, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345', relationshipSignals: { unansweredQuestions: [] }, history: MARK, conversationBrief: MARK, context: '',
    outboundSends: [{ ms: now - 600000, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride.' }] }, x || {});
};

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let src; try { src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  let lastSb = null;
  const at = (now) => {
    const sb = loadPopup(f, { withAuth: true }); lastSb = sb;
    vm.runInContext('(function(){ var RD = Date, FIX = ' + now + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
    const run = (e) => vm.runInContext(e, sb);
    sb.__KIA = KIA;
    run('_lpSoldFeeds.sold = { units: [] }; _lpSoldFeeds.deal = { units: [] };'
      + '_lpValueFactCache["6190"] = { invRaw: { units: globalThis.__KIA, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; _lpApplySoldFilter("6190");');
    const g = (d, o) => { o = o || {}; const logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {};
      try { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = ' + JSON.stringify(o.chip ? d.autoLeadId : '') + '; window._lpAddApptAt = 0; window._lpGrabStartedAt = 0;');
        sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
        const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') })));
        return { p, logs, opts: p.split('\n').filter(l => /^Option: /.test(l)) }; } finally { sb.console.log = ol; sb.console.warn = ow; } };
    g.run = run; return g;
  };
  const sun = at(SUN), mon = at(MON);
  const line = (p, rx) => (p.split('\n').find(l => rx.test(l)) || '');
  const STEP4_TAIL = ' They follow the invitation to go over their options and are for that: never to see or drive the 2027 Kia Telluride SX, whose place on the lot is not confirmed.';
  const VD_TAIL = 'and say what you will go over with them: the times are to come in and go over their options, never to see or drive the car on the lead.';

  console.log(' 1. Sunday, the store closed: a first reach-out, the car on the lead not confirmed on the lot, only the assistant has written:');
  const a = sun(LEAD(SUN));
  check('two Monday times print; no light ask and no "times withheld"', () =>
    [a.opts.length, a.opts.every(o => /^Option: \d{1,2}:\d{2} [AP]M Monday, December 14$/.test(o)), /LIGHT ASK, NO TIMES/.test(a.p), /APPOINTMENT TIMES WITHHELD/.test(a.p)], [2, true, false, false]);
  check('the invitation comes first: come in and go over their options, the car not said to be here', () =>
    /^3\. A warm invitation that follows from it: come in and go over their options -- do not say the car is here; its place on the lot is not confirmed\.$/m.test(a.p), true);
  check('the time step says the times are for going over their options, never to see or drive the car', () => line(a.p, /^4\. Two specific appointment times/).endsWith(STEP4_TAIL), true);
  check('the VISIT DECISION says the car is not confirmed and the times are to go over their options -- not "say what will be ready"', () =>
    [/^VISIT DECISION FOR THIS MESSAGE: this is our first reach-out on this lead, the car on it is not confirmed on the lot, and they are close by/m.test(a.p),
     line(a.p, /^VISIT DECISION FOR THIS MESSAGE/).indexOf(VD_TAIL) >= 0, /say what will be ready for them/.test(a.p)], [true, true, false]);
  check('(existing) the not-confirmed rules stand: VEHICLE NOTE, never "here", offer to confirm the exact unit', () =>
    /VEHICLE NOTE: A stock number is on the lead, but today's live inventory feed does not show that unit as this vehicle, so its presence on the lot is NOT confirmed\. Do NOT say it is here, available, or ready to see\. Reference the model, and offer to confirm the exact unit\./.test(a.p), true);
  const TB = 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride. Would Monday at 10:00 AM or Monday at 2:00 PM work for you?';
  const sp = sun(LEAD(SUN, { lastSubstantiveOutboundMsg: TB, lastOutboundMsg: TB, outboundSends: [{ ms: SUN - 600000, title: 'Outbound Email', body: TB }] }));
  check('the assistant already named times: the two times still print (not "times withheld")', () => [sp.opts.length, /APPOINTMENT TIMES WITHHELD/.test(sp.p)], [2, false]);
  check('the diagnostics say why', () => [
    a.logs.some(l => /^\[LP TIMES DIAG\] the car on the lead is not confirmed on the lot; the first reach-out asks them in to go over their options with two times/.test(l)),
    a.logs.some(l => /^\[LP FIRST-HUMAN-TOUCH DIAG\] the car on the lead is not confirmed on the lot; the first reach-out invites them in to go over their options -> two times/.test(l)),
    a.logs.some(l => /^\[LP VISIT DECISION DIAG\][^\n]*owner: the FIRST REACH-OUT on a car not confirmed here/.test(l))], [true, true, true]);

  console.log(' 2. Monday morning, the store open:');
  const b = mon(LEAD(MON));
  check('two times today, the same framing', () => [b.opts.length, b.opts.every(o => /^Option: \d{1,2}:\d{2} [AP]M today$/.test(o)), line(b.p, /^4\. Two specific appointment times/).endsWith(STEP4_TAIL)], [2, true, true]);

  console.log(' 3. the invitation by journey stage (the pricing stage said "they can drive it"):');
  check('asked for pricing, the car not confirmed: the numbers and their options, no "drive it"', () => {
    const run = sun.run; run('globalThis.__bj = _lpBuyingJourney; _lpBuyingJourney = function () { return { stage: "ASKED FOR PRICING", evidence: "test" }; };');
    try { return [run('_lpFirstReachWarm')(LEAD(SUN)).invite, run('_lpFirstReachWarm')(LEAD(SUN, { stockNum: 'K0002', _pdUnitStock: 'K0002', _pdStatus: 'A' })).invite]; }
    finally { run('_lpBuyingJourney = globalThis.__bj;'); } },
    ['you will have the numbers ready to go over with them, along with their options -- do not say the car is here; its place on the lot is not confirmed',
     'you will have the numbers ready, and they can drive it while you go over them together']);

  console.log(' 4. controls -- as before:');
  const ok = sun(LEAD(SUN, { stockNum: 'K0002' }));
  check('the car confirmed in the feed: two times, "say what will be ready for them", no not-confirmed wording', () =>
    [ok.opts.length, /^VISIT DECISION FOR THIS MESSAGE: this is our first reach-out on this lead and they are close by/m.test(ok.p), /say what will be ready for them/.test(ok.p), ok.p.indexOf(STEP4_TAIL) >= 0], [2, true, true, false]);
  const tr = sun(LEAD(SUN, { isInTransit: true }));
  check('in transit: the light ask, no times', () => [tr.opts.length, /LIGHT ASK, NO TIMES/.test(tr.p)], [0, true]);
  const ps = sun(LEAD(SUN, { vehiclePendingSale: true }));
  check('a pending sale on the car: no times from this rule', () => [ps.opts.length, /car on it is not confirmed on the lot/.test(ps.p)], [0, false]);
  const ai = sun(LEAD(SUN, { leadSource: 'AI Buying Signals' }));
  check('an AI Buying Signals lead: no times from this rule', () => [ai.opts.length, ai.p.indexOf(STEP4_TAIL) >= 0 || /car on it is not confirmed on the lot/.test(ai.p)], [0, false]);
  const au = sun(LEAD(SUN, { dealerId: '21135', store: 'Audi Lafayette', vehicle: '2026 Audi Q5 Premium', stockNum: 'K0019' }));
  check('Audi Lafayette (the car presented as available): no times from this rule', () => [au.opts.length, /car on it is not confirmed on the lot/.test(au.p)], [0, false]);
  const far = sun(LEAD(SUN, { customerZip: '78701' }));   // a city ZIP past the 75-mile visit radius
  check('a customer a long way off: the light invite and the light ask, no times', () => [far.opts.length, /FIRST REACH-OUT — LIGHT VISIT INVITE, NO TIMES/.test(far.p), /LIGHT ASK, NO TIMES/.test(far.p)], [0, true, true]);
  const ch = sun(LEAD(SUN), { chip: true });
  check('the agent pressed Add Appt: the chip\'s own line and its two times, not this rule', () =>
    [ch.opts.length, /^VISIT DECISION FOR THIS MESSAGE: the agent asked for the appointment/m.test(ch.p), ch.logs.some(l => /^\[LP TIMES DIAG\] the car on the lead is not confirmed/.test(l))], [2, true, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
