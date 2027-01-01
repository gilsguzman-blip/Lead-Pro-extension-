#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('next-day-email-926.test.js');
process.env.TZ = 'America/Chicago';   // the store's clock: Sunday 12/13 is a closed day, Monday 12/14 is open
// (v9.7.926) THE NEXT-DAY TIMING LINE WAS COPIED INTO THE EMAIL. Kia Baytown lead 3129550094 (log451, on 925): the email read
// "I can plan ahead to make your visit smooth." -- the prompt's own "- Email: Frame as planning ahead to make their visit smooth.",
// turned into a sentence (the voicemail, which had no such line, said what would be ready). Owner, 12/13: "Build 926 with the email
// fix". The line now says what the email does and names the sentence it must not write. v9.7.869 removed this block's example
// sentence for the same reason. Runs the real sold filter, populateFromData and buildUserPrompt. Placeholder data only.
//
// Usage: node tests/next-day-email-926.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: next-day-email-926.test.js <popup.js> [popup.js...]'); process.exit(2); }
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
const KIA = [U('Telluride LX', 'Glacial White Pearl', 40565, 'K0001'), U('Telluride LX', 'Panthera Metal', 41070, 'K0002'), U('Telluride S', 'Ebony Black', 46465, 'K0003')];
const SOLD_LOG = [{ stock: 'K0001', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-09T09:35', store: '6190' }];
const LEAD = (now, x) => {
  const day = new Date(now).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: '2-digit', day: '2-digit', year: 'numeric' });
  const MARK = '[' + day + ' 8:30 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
  return Object.assign({ autoLeadId: 'TEST026A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Kia Telluride LX', condition: 'New',
    stockNum: 'K0001', vin: '', _pdStatus: 'A', _pdUnitStock: 'K0001', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Facebook', convState: 'first-touch', leadAgeDays: 0,
    hasOutbound: true, totalNoteCount: 3, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345', relationshipSignals: { unansweredQuestions: [] }, history: MARK, conversationBrief: MARK, context: '',
    outboundSends: [{ ms: now - 600000, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride.' }] }, x || {});
};
const NEW_LINE = '- Email: the same two times as the text. No sentence about our own planning or preparation ("plan ahead", "make your visit smooth"): what they are coming to see, or what will be ready for them, says it better.';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let src; try { src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  // one sandbox per clock
  const at = (now) => {
    const sb = loadPopup(f, { withAuth: true });
    vm.runInContext('(function(){ var RD = Date, FIX = ' + now + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
    const run = (e) => vm.runInContext(e, sb);
    sb.__KIA = KIA; sb.__SOLD = SOLD_LOG;
    run('_lpSoldFeeds.sold = { units: globalThis.__SOLD }; _lpSoldFeeds.deal = { units: [] };'
      + '_lpValueFactCache["6190"] = { invRaw: { units: globalThis.__KIA, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; _lpApplySoldFilter("6190");');
    return (d) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {};
      try { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = ""; window._lpGrabStartedAt = 0;'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
        return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  };
  const sun = at(SUN), mon = at(MON);
  const block = (p, head) => { const ls = p.split('\n'), i = ls.findIndex(l => l.indexOf(head) === 0); return i < 0 ? [] : ls.slice(i, i + 4); };

  console.log(' 1. lead 3129550094 shape (log451): Sunday, the store closed, the sold pivot\'s alternative in stock, two Monday times:');
  const a = sun(LEAD(SUN));
  const nd = block(a, 'TIMING — NEXT-DAY');
  check('the next-day block prints, with the times said once and their day', () =>
    [nd[0], /^- The times, said once with their day: \d{1,2}:\d{2} [AP]M or \d{1,2}:\d{2} [AP]M tomorrow \(Monday, December 14\)\.$/.test(nd[1] || '')], ['TIMING — NEXT-DAY: Appointments are for tomorrow. Be proactive, not urgent.', true]);
  check('its email line says what the email does, not a sentence to copy', () => [nd[2], nd[3]], [NEW_LINE, '- Tone: organized and thoughtful. No urgency — just proactive service.']);
  check('"Frame as planning ahead to make their visit smooth" is gone; "plan ahead" appears once in the prompt, inside the ban', () =>
    [/Frame as planning ahead/.test(a), a.split('plan ahead').length - 1, a.split('visit smooth').length - 1], [false, 1, 1]);

  console.log(' 2. a first reach-out with the car on the lead in stock, Sunday (no sale; the same block):');
  const b = sun(LEAD(SUN, { stockNum: 'K0002', _pdUnitStock: 'K0002' }));
  check('the same email line, and no "Frame as planning ahead"', () => [block(b, 'TIMING — NEXT-DAY')[2], /Frame as planning ahead/.test(b)], [NEW_LINE, false]);

  console.log(' 3. control: Monday morning, the store open, a same-day time:');
  const c = mon(LEAD(MON, { stockNum: 'K0002', _pdUnitStock: 'K0002' }));
  check('(existing) the same-day morning block, unchanged; no next-day block', () =>
    [block(c, 'TIMING — MORNING')[0], /TIMING — NEXT-DAY/.test(c), c.indexOf(NEW_LINE) >= 0],
    ['TIMING — MORNING: Full day ahead. Store open until 8:00 PM.', false, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
