#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('rewrite-facts-918.test.js');
// (v9.7.918) THE REWRITE CHANGES THE SHAPE OF THE TEXT, NOT ITS FACTS. Owner, 12/11: "VOI was generic but the model says the Civic is
// ready to test drive ... I've been seeing a rash of these simple mistakes on already built logic." Then: "Build 918 with all three".
//  (1) A rewrite that states what neither the first pass nor the email states, and our records do not hold, does not ship: Honda
//      Lafayette lead 3128888660 ("the 2026 Honda Civic is ready for a test drive", no unit identified) and a 12/10 Sienna ("I'll
//      confirm the Heavy Metal color and AWD" became "is here in Heavy Metal with AWD"; its record says FWD). The rewrite is told too.
//  (2) "Confirm the vehicle is real and available" is said only of a unit that is confirmed here (third-party and CarGurus leads).
//  (3) A unit the sold log holds back is not confirmed by VinSolutions' Status A (the 12/10 Sienna was delivered 12/1).
// Executes _lpRewriteNewFacts, _lpRefineSms (worker stubbed), _lpBuildSmsRefinePrompt, _lpFeedUnitCheck, populateFromData and
// buildUserPrompt. Placeholder data only.
//
// Usage: node tests/rewrite-facts-918.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: rewrite-facts-918.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
const SIG = '\nAgent\nTest Store\n(555) 010-0100';
const CIVIC1 = 'Test, thanks for your online inquiry. The 2026 Honda Civic is a great choice. I’d be glad to set you up for a test drive, and I’ll have everything ready for you when you arrive. I have 1:00 PM or 1:45 PM today. Which works better?';
const CIVIC2 = 'Test, the 2026 Honda Civic is ready for a test drive, and I’ll have everything ready when you arrive. Would 1:00 PM or 1:45 PM today work better?';
const CIVIC_EMAIL = 'Subject: A test drive in the 2026 Civic\n\nTest,\n\nThanks for your online inquiry. The 2026 Honda Civic is a great choice. I’d be glad to set you up for a test drive, and I’ll have everything ready for you when you arrive.\n\nI have 1:00 PM or 1:45 PM today. Which works better?\n\nAgent Name\nTest Store';
const SIENNA1 = 'Test, yes, we can communicate by email. The 2026 Toyota Sienna XLE is here, and I’ll confirm the Heavy Metal color and AWD configuration in my email so you have the exact details before choosing a time to see it.';
const SIENNA2 = 'Test, yes, email works. The 2026 Sienna XLE is here in Heavy Metal with AWD, so you can see the exact configuration without waiting. Would 3:00 PM or 3:45 PM today work better?';
const SIENNA_EMAIL = 'Yes, email works. The 2026 Toyota Sienna XLE is here, and I’m confirming the Heavy Metal color and AWD configuration for you.\n\nWould 3:00 PM or 3:45 PM today work for you?';

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (nm) => { const x = run('typeof ' + nm + ' === "function" ? ' + nm + ' : null'); if (!x) throw new Error(nm + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log; sb.console.log = () => {}; try { return g(); } finally { sb.console.log = ol; } };
  const nf = (p1, out, em, d) => quiet(() => fn('_lpRewriteNewFacts')(p1, out, em, d));

  console.log(' 1. what the rewrite may not add:');
  check('the Civic: "is ready for a test drive", presence not confirmed -> held', () => nf(CIVIC1, CIVIC2, CIVIC_EMAIL, { vehicle: '2026 Honda Civic', _lpPresenceConfirmed: false }).length, 1);
  check('the Sienna: "in Heavy Metal with AWD" -- only promised, record FWD, no feed color -> held for both; its times were in the email', () =>
    nf(SIENNA1, SIENNA2, SIENNA_EMAIL, { vehicle: '2026 Toyota Sienna XLE', stockNum: 'TEST001A', color: 'Heavy Metal', voiDrivetrain: 'FWD', _lpPresenceConfirmed: false })
      .map(x => x.replace(/ \(.*$/, '')), ['stated the color "heavy metal"', 'stated AWD']);
  check('a time in neither the first pass nor the email -> held', () =>
    nf('Test, the Civic is a great choice. When could you come by?', 'Test, would 2:15 PM or 3 PM today work?', 'Test,\n\nWhen could you come by?', { vehicle: '2026 Honda Civic', _lpPresenceConfirmed: true }), ['offered 2:15 / 3:00']);
  check('control: presence confirmed -> "the 2026 Carnival EX is here" ships', () =>
    nf('Test, I’m taking your target to my manager.', 'Test, I’ll take your target to my manager. The 2026 Carnival EX is here.', '', { vehicle: '2026 Kia Carnival EX', _lpPresenceConfirmed: true }), []);
  check('control: what the email states (a comparable "we have in stock ... in Platinum White Pearl") ships', () =>
    nf('Test, the EX-L has sold. Would you like a video of the LX instead?', 'Test, I’ll send a video of the LX in Platinum White Pearl. It is a comparable option we have in stock.',
      'The EX-L has sold. A comparable option we have in stock is a 2024 Honda Accord LX in Platinum White Pearl.', { vehicle: '2024 Honda Accord EX-L', _lpPresenceConfirmed: false }), []);
  check('control: "I\'ll have everything ready", a question about color, a reworded promise to check -> nothing', () =>
    nf('Test, I can check the Civic options for you.', 'Test, I’ll check the Civic options and have everything ready for your test drive. Is blue a must?', '', { vehicle: '2026 Honda Civic', _lpPresenceConfirmed: false }), []);
  check('control: a drivetrain on its record, and a color the feed gives this unit', () =>
    quiet(() => { run('_lpValueFactCache["6191"] = { inv: { units: [{ stock: "TEST002B", vehicle: "2026 Honda Pilot Sport", year: 2026, make: "Honda", model: "Pilot Sport", color: "Sonic Gray Pearl", drive: "AWD" }] } };');
      return nf('Test, the Pilot Sport is here.', 'Test, the Pilot Sport is here in gray with AWD.', '', { dealerId: '6191', vehicle: '2026 Honda Pilot Sport', stockNum: 'TEST002B', _lpPresenceConfirmed: true }); }), []);

  console.log(' 2. the rewrite step (worker stubbed):');
  const refine = async (p1, email, reply, d) => { const logs = []; sb.__reply = reply; sb.__d = d;
    run('window._leadProResolvedSigner = { firstName: "Agent", phone: "(555) 010-0100" }; window._leadProResolvedContext = { storeName: "Test Store" };'
      + 'window._lpRegenChipKey = ""; window._lpNoApptLeadId = ""; window._lpActiveProhibitions = [];'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function () { var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = (...a) => logs.push(a.join(' '));
    let out; try { out = await run('_lpRefineSms(' + JSON.stringify(p1) + ', ' + JSON.stringify(email) + ', globalThis.__d)'); } catch (e) { out = 'THREW ' + e.message; }
    sb.console.log = ol; if (process.env.SHOWLOG) console.log(logs.filter(l => /REFINE/.test(l)).join('\n')); return [out === null ? 'first pass' : 'rewrite', logs.some(l => /kept the first pass — the rewrite said the car is here or ready \("is ready"\) but its presence is not confirmed -- it is in neither the first pass nor the email/.test(l))]; };
  const CIV = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2026 Honda Civic', dealerId: '24399', convState: 'first-touch', history: '', context: '', _lpPresenceConfirmed: false };
  await acheck('the Civic rewrite -> the first pass ships, and the log says why', () => refine(CIVIC1 + SIG, CIVIC_EMAIL, CIVIC2 + SIG, CIV), ['first pass', true]);
  await acheck('control: the same rewrite on a confirmed unit ships', () => refine(CIVIC1 + SIG, CIVIC_EMAIL, CIVIC2 + SIG, Object.assign({}, CIV, { _lpPresenceConfirmed: true })), ['rewrite', false]);
  check('the rewrite is told when the unit is not confirmed (and not when it is)', () => quiet(() => {
    const rp = (d) => fn('_lpBuildSmsRefinePrompt')(CIVIC1, CIVIC_EMAIL, d);
    return [/━━━ THE CAR IS NOT CONFIRMED HERE ━━━\nNever write that it is here, in stock, on the lot, available or ready/.test(rp(CIV)), /THE CAR IS NOT CONFIRMED HERE/.test(rp(Object.assign({}, CIV, { _lpPresenceConfirmed: true })))]; }), [true, false]);

  console.log(' 3. a unit the sold log holds back is not confirmed by VinSolutions\' status:');
  const fuc = (held) => quiet(() => { run('_lpValueFactCache["6189"] = { inv: { units: [{ stock: "TEST004D", vehicle: "2026 Toyota Camry LE", year: 2026, make: "Toyota", model: "Camry LE" }], _lpSoldOut: ' + JSON.stringify(held) + ' } };');
    const r = fn('_lpFeedUnitCheck')({ dealerId: '6189', stockNum: 'TEST003C', vehicle: '2026 Toyota Sienna XLE', _pdUnitStock: 'TEST003C', _pdStatus: 'A' }); return [r.confirmed, /held back as sold \(sold log: Delivered 2026-12-01\)/.test(r.why)]; });
  check('held back as "Delivered 2026-12-01", VinSolutions Status A -> not confirmed, and the reason says so', () => fuc([{ stock: 'TEST003C', why: { source: 'sold log', status: 'Delivered', date: '2026-12-01' } }]), [false, true]);
  check('control: not held back -> VinSolutions Status A still confirms it', () => fuc([{ stock: 'TEST999Z', why: { source: 'sold log', status: 'Delivered', date: '2026-12-01' } }]), [true, false]);

  console.log(' 4. "confirm the vehicle is real and available" only for a confirmed unit:');
  const bup = (src, conf) => quiet(() => { const d = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2026 Honda Civic', leadSource: src, dealerId: '24399', store: 'Community Honda Lafayette',
      convState: 'first-touch', hasOutbound: false, history: '', context: '', _lpPresenceConfirmed: conf };
    run('leadContext = "";'); return sb.__lp.buildUserPrompt(d); });
  check('third-party lead, not confirmed -> no "Confirm the vehicle is real and available"; told it is not confirmed here', () => {
    const p = bup('Honda Thirdparty', false); return [/Confirm the vehicle is real and available/.test(p), /Give them a reason to visit and close in whatever way fits where this customer is\. This unit is NOT confirmed here/.test(p)]; }, [false, true]);
  check('control: third-party lead, confirmed -> the line stays', () => /Confirm the vehicle is real and available/.test(bup('Honda Thirdparty', true)), true);
  check('CarGurus lead, not confirmed -> "show them it is worth coming in to see", not "confirm ... available"', () => {
    const p = bup('CarGurus', false); return [/Your job is to confirm the vehicle is real, available/.test(p), /Your job is to show them it is worth coming in to see\. This unit is NOT confirmed here/.test(p)]; }, [false, true]);
  check('populateFromData keeps the decision on the lead (no stock number -> false)', () => quiet(() => {
    const d = { name: 'Test Buyer', vehicle: '2026 Honda Civic', dealerId: '24399', history: '', conversationBrief: '', context: '' };
    run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(d); return d._lpPresenceConfirmed; }), false);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
