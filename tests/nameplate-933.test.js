#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('nameplate-933.test.js');
// (v9.7.933) A HIGHLANDER IS NOT A GRAND HIGHLANDER. Toyota Baytown lead 3132360389 (log456, 12/17, on 932): a Facebook lead with no
// vehicle on file; the connected call's note read "wants 26 highlanders, we only have 27 limited, wanted to see what rebates we have".
// Nothing read a model named on a call when the lead has no vehicle, so the prompt said "NO VEHICLE IS ATTACHED" and carried no
// stock, and the text said "We have 2027 Highlander Limited models available". The 2027 Limiteds on the lot are Grand Highlander
// Limiteds; there is no new Highlander. Gil: ask whether they are open to pre-owned, give an example, then pivot to the new Grand
// Highlander options. Every stock count that matched "Highlander" also counted Grand Highlanders; those are fixed with it.
// Executes _lpIsNameplate, _lpCallNamedModel, _lpOwnWordsModel, _lpCallWantsUnits, populateFromData, buildUserPrompt and
// _lpAmericanSpelling (the render pipeline). Placeholder data only.
//
// Usage: node tests/nameplate-933.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: nameplate-933.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const E = (when, tag, title, body) => '[' + when + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = '[12/17/2026 1:20 PM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const NOTE_1217 = 'wants 26 highlanders, we only have 27 limited, wanted to see what rebates we have hung up while i went to check';
const CALL = (body, title) => E('12/17/2026 1:41 PM', 'AGENT', title || 'Outbound phone call (Contacted)', 'By: Agent Name ' + body);
const GEN = E('12/17/2026 1:24 PM', 'NOTE', 'General Note', 'By: Agent Name no dupe');
const U = (stock, year, model, condition, color, make) => ({ stock, stockNum: stock, vin: 'TESTVIN' + stock, vehicle: year + ' ' + (make || 'Toyota') + ' ' + model, year,
  make: make || 'Toyota', model, condition, certified: false, color, price: null });
// The shape of the 12/17 lot: no new Highlander; two new 2027 Grand Highlander Limiteds and a Hybrid MAX Platinum; pre-owned of each.
const LOT = [U('T0001', 2027, 'Grand Highlander Limited', 'new', 'Pearl'), U('T0002', 2027, 'Grand Highlander Limited', 'new', 'Blueprint'),
  U('T0003', 2027, 'Grand Highlander Hybrid MAX Platinum', 'new', 'Cloud'), U('T0004', 2021, 'Highlander Limited', 'used', 'Pearl'),
  U('T0005', 2021, 'Highlander Platinum', 'used', 'Black'), U('T0006', 2024, 'Grand Highlander Hybrid Limited', 'cpo', 'Silver'),
  U('T0007', 2025, 'Highlander Limited', 'cpo', 'Gray'), U('T0008', 2027, 'Camry SE', 'new', 'White')];
const LEAD = (x) => { const d = Object.assign({ autoLeadId: 'TEST933A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Agent Name', vehicle: '',
  condition: '', stockNum: '', vin: '', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Facebook', convState: 'call-followup', isFollowUp: true,
  leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 5, phone: '(555) 010-0199', email: 'test@example.com', lastInboundMsg: '',
  relationshipSignals: {}, outboundSends: [], pdPresent: true, pdHasLeadVehicle: false, pdVoiCount: 0, history: CALL(NOTE_1217) + GEN + MARK }, x || {});
  if (!('conversationBrief' in (x || {}))) d.conversationBrief = 'CONVERSATION TRANSCRIPT (newest first):\n---\n' + d.history + '---\n'; return d; };
const SMS_1217 = 'Test, I\u2019m confirming the current rebates on the 2026 Highlander you asked about on Facebook. We have 2027 Highlander Limited models available. Are you set on a 2026, or would you consider a 2027 Limited?';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (name) => { try { return run(name); } catch (e) { return () => 'MISSING ' + name; } };
  const cache = run('_lpValueFactCache');
  const lot = (id, units) => { cache[id] = { inv: { units }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; };
  lot('6189', LOT); lot('6190', []); lot('6191', []); lot('24399', []);
  const grab = (x) => { const ol = sb.console.log, ow = sb.console.warn, logs = []; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {};
    try { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); const d = LEAD(x); sb.__L = d; run('lastScrapedData = globalThis.__L;');
      sb.populateFromData(d); const c = run('leadContext'); return { d, c, p: sb.__lp.buildUserPrompt(Object.assign({}, d, { context: c })), logs };
    } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const render = (text, dealerId) => { const ol = sb.console.log, logs = []; sb.console.log = (...a) => logs.push(a.join(' '));
    try { sb.__L = { dealerId: dealerId || '6189' }; run('lastScrapedData = globalThis.__L;'); return { out: fn('_lpAmericanSpelling')(text), logs }; } finally { sb.console.log = ol; } };

  console.log(' 1. a Grand Highlander is not a Highlander:');
  const isNp = fn('_lpIsNameplate');
  check('Grand Highlander no; Highlander, Highlander Hybrid yes; Corolla Cross is not a Corolla; both named -> yes', () => [
    isNp('highlander', '2027 Toyota Grand Highlander Limited'), isNp('highlander', '2025 Toyota Highlander Limited'), isNp('highlander', 'Highlander Hybrid XLE'),
    isNp('corolla', '2026 Toyota Corolla Cross LE'), isNp('corolla', '2026 Toyota Corolla LE'), isNp('highlander', 'a Grand Highlander and a Highlander')],
    [false, true, true, false, true, true]);

  console.log(' 2. a model a connected call on this lead says they want:');
  const callNm = fn('_lpCallNamedModel');
  check('the 12/17 note -> highlander (plural read), 12/17, a 2026, no condition word', () => { const r = callNm(LEAD()); return r && [r.model, r.date, r.year, r.condition]; },
    ['highlander', '12/17', 2026, '']);
  check('a model we said we have is not theirs; the longer name wins; Corolla Cross is read whole', () => [
    callNm(LEAD({ history: CALL('told him we only have grand highlanders right now, hung up') + MARK })),
    callNm(LEAD({ history: CALL('we only have grand highlanders, he wants a highlander') + MARK })).model,
    callNm(LEAD({ history: CALL('wants a grand highlander limited') + MARK })).model,
    callNm(LEAD({ history: CALL('looking for a used corolla cross') + MARK })).model], [null, 'highlander', 'grand highlander', 'corolla cross']);
  check('controls: no-contact call, a call on an older lead, no marker, a car they trade, another brand at this store -> no Highlander', () => [
    callNm(LEAD({ history: CALL(NOTE_1217, 'Outbound phone call (No Contact)') + MARK })),
    callNm(LEAD({ history: GEN + MARK + CALL(NOTE_1217) })),
    callNm(LEAD({ history: CALL(NOTE_1217) })),
    (callNm(LEAD({ history: CALL('trading in his highlander, wants a camry') + MARK })) || {}).model,
    callNm(LEAD({ dealerId: '6191', history: CALL(NOTE_1217) + MARK }))], [null, null, null, 'camry', null]);

  console.log(' 3. the 12/17 lead, through populateFromData and the prompt:');
  const r = grab();
  check('the call\'s model is the named model; Grand Highlanders are not counted as Highlanders; no unit promoted', () => {
    const n = r.d._lpNamedModel || {}; return [n.phrase, n.call && n.call.date, n.count, r.d.vehicle, r.d.stockNum]; }, ['Highlander', '12/17', 3, '', '']);
  check('it reads as said on the call, and answers from the lot instead of asking what they want', () => [
    /THE CUSTOMER NAMED A MODEL, NOT A UNIT: on the 12\/17 call they told us they want "Highlander"\. No vehicle is on file, and 3 units in stock match/.test(r.c),
    /do not ask that again: answer it with what is on our lot, in the order given just below\./.test(r.c)], [true, true]);
  check('the two are told apart, with the stock of each and the 2027 note read as a Grand Highlander', () => [
    r.c.includes('HIGHLANDER AND GRAND HIGHLANDER ARE TWO DIFFERENT MODELS: the Grand Highlander is its own model, not a Highlander trim. Never call a Grand Highlander a "Highlander"'),
    r.c.includes('On our lot right now -- Highlander: no new ones; pre-owned: 2025 Highlander Limited (certified), 2021 Highlander Limited, 2021 Highlander Platinum. Grand Highlander: new: 2027 Grand Highlander Limited (2), 2027 Grand Highlander Hybrid MAX Platinum; pre-owned: 2024 Grand Highlander Hybrid Limited (certified).'),
    r.c.includes('Every 2027 in this family on our lot is a Grand Highlander -- we have no 2027 Highlander -- so a "27" or a 2027 in our notes means a Grand Highlander.')],
    [true, true, true]);
  check('Gil\'s order: no new Highlander -> open to pre-owned? one example -> the new Grand Highlander Limiteds', () =>
    r.c.includes('They asked for 2026 Highlanders and we have no new one. In this order: say plainly that we do not have a new Highlander right now; ask whether they would be open to a pre-owned one, naming one as an example (the certified 2025 Highlander Limited); then offer the new Grand Highlander as the other way to go, by its full name. For example: "We don\u2019t have any new Highlanders right now. Would you be open to a pre-owned one? We have a certified 2025 Highlander Limited. If you\u2019d rather go new, we do have two 2027 Grand Highlander Limiteds available."'), true);
  check('the lines that argued with it are gone, and the Facebook line points at the order', () => [
    /NO VEHICLE IS ATTACHED TO THIS LEAD/.test(r.p), /CRM CONFIRMS: no vehicle of interest/.test(r.p), /confirm you carry this model/.test(r.p),
    /- They asked for a model we do not have new right now: follow the order in HIGHLANDER AND GRAND HIGHLANDER ARE TWO DIFFERENT MODELS above\./.test(r.p),
    /Vehicle:\s+\(none on file\) ← On the 12\/17 call the customer told us the MODEL they want — "Highlander"/.test(r.p)], [false, false, false, true, true]);
  check('the diags name it', () => [r.logs.some(l => /^\[LP NAMED-MODEL DIAG\] the 12\/17 call says they want "highlander" \(source "Facebook"\); 3 unit\(s\) in stock match/.test(l)),
    r.logs.some(l => /^\[LP NAMEPLATE DIAG\] asked for Highlander \| Highlander new:0 pre-owned:3 \| Grand Highlander new:3 pre-owned:1 \| order: "We don/.test(l))], [true, true]);

  console.log(' 4. other lots and other ways in:');
  lot('6189', LOT.filter(u => !/^Highlander/.test(u.model)));
  const noUsed = grab();
  check('no Highlander at all -> Gil\'s first sentence: none, but two 2027 Grand Highlander Limiteds', () =>
    noUsed.c.includes('For example: "We don\u2019t have any Highlanders right now, but we do have two 2027 Grand Highlander Limiteds available."'), true);
  lot('6189', LOT.concat([U('T0009', 2027, 'Highlander XLE', 'new', 'Black')]));
  const haveNew = grab();
  check('a new Highlander on the lot -> told apart, no "we don\'t have", the usual Facebook line', () => [
    /ARE TWO DIFFERENT MODELS/.test(haveNew.c), /They asked for 2026 Highlanders and we have no new one/.test(haveNew.c), /No specific unit is confirmed in stock for this VOI/.test(haveNew.p)],
    [true, false, true]);
  lot('6189', LOT);
  const ownWords = grab({ history: E('12/17/2026 1:30 PM', 'CUSTOMER', 'Inbound Text Message', 'do you have any highlanders?') + MARK, convState: 'active-follow-up', hasCustomerReply: true,
    lastInboundMsg: 'do you have any highlanders?' });
  check('the customer\'s own "any highlanders?" -> the same count and the same order', () => [(ownWords.d._lpNamedModel || {}).phrase, (ownWords.d._lpNamedModel || {}).count,
    /in their own words they want "Highlander"/.test(ownWords.c), /If you\u2019d rather go new, we do have two 2027 Grand Highlander Limiteds available\./.test(ownWords.c)], ['Highlander', 3, true, true]);
  const units = fn('_lpCallWantsUnits'), cw = fn('_lpCallWants');
  const camry = LEAD({ vehicle: '2027 Toyota Camry SE', history: CALL('wants a used highlander') + MARK });
  check('a lead on a Camry, the call wants a used Highlander -> the pre-owned Highlanders, not the certified Grand Highlander', () => {
    const w = cw(camry); return w && units(camry, w).map(u => u.text); },
    ['2025 Toyota Highlander Limited in Gray', '2021 Toyota Highlander Limited in Pearl', '2021 Toyota Highlander Platinum in Black']);

  console.log(' 5. the backstop, in the render pipeline:');
  const fixed = render(SMS_1217);
  check('the 12/17 text: "2027 Highlander Limited" -> "2027 Grand Highlander Limited"; the 2026 ask is left alone; diag', () => [fixed.out.includes('We have 2027 Grand Highlander Limited models available.'),
    fixed.out.includes('the 2026 Highlander you asked about'), fixed.logs.some(l => /^\[LP NAMEPLATE DIAG\] the draft gave .* "2027 Highlander"/.test(l))], [true, true, true]);
  check('controls: "we don\'t have a 2027 Highlander", a draft that already says Grand Highlander, a 2021 Highlander on the lot, a lot with no Grand Highlander', () => [
    render('We don\u2019t have a 2027 Highlander Limited right now.').out, render('Two 2027 Grand Highlander Limiteds, or the 2027 Highlander note.').out,
    render('The 2021 Highlander Limited is here.').out, render('We have 2027 Highlander Limited models available.', '6190').out],
    ['We don\u2019t have a 2027 Highlander Limited right now.', 'Two 2027 Grand Highlander Limiteds, or the 2027 Highlander note.', 'The 2021 Highlander Limited is here.',
      'We have 2027 Highlander Limited models available.']);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
