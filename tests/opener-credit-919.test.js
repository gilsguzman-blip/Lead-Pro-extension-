#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('opener-credit-919.test.js');
// (v9.7.919) Owner, 12/12: "Build 919 with all four". Three of them are the extension's:
//  (1) THE VEHICLE-FIRST OPENER, HELD IN CODE. Audi Lafayette lead 3128762202 (12/11, on 914): "the 2026 Audi options are what I
//      can check for you." -- the shape v9.7.874 named in both opener rules and left to the prompt. _lpHouseGuard turns it around.
//  (2) WHY THE TEXT REWRITE DID OR DID NOT SHIP, AS A CODE. Each [LP SMS REFINE DIAG] outcome leaves a fixed code on
//      window._lpRefineOutcome and the feedback row carries it (meta.smsRewrite); the daily report (v1.27) counts them.
//  (3) A ROW BELONGS TO ITS OWN LEAD. Honda Baytown lead 2108754054 (12/11, on 918): a regenerate left unsent, the next lead grabbed,
//      a voicemail made and copied there -- and the copy was credited to the first lead as "sent after a regenerate". A different
//      lead now closes the last lead's row (unsent, with the drafts the grab cleared), and a draft stamped for another lead is not
//      credited to it.
// Executes _lpHouseGuard, _lpRefineOutcomeCode, _lpRefineSms (worker stubbed), _lpFeedbackCaptureMeta, clearFields,
// populateFromData and _lpFeedbackSend (fetch captured). Placeholder data only.
//
// Usage: node tests/opener-credit-919.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: opener-credit-919.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const AUDI = 'Test, the 2026 Audi options are what I can check for you. You sent your request through our website, and as your Concierge, I can have the details ready before you visit. Which Audi model are you interested in?';
const CIVIC1 = 'Test, thanks for your online inquiry. The 2026 Honda Civic is a great choice. I’d be glad to set you up for a test drive, and I’ll have everything ready for you when you arrive. I have 1:00 PM or 1:45 PM today. Which works better?';
const CIVIC2 = 'Test, the 2026 Honda Civic is ready for a test drive, and I’ll have everything ready when you arrive. Would 1:00 PM or 1:45 PM today work better?';
const CIVIC_EMAIL = 'Subject: A test drive in the 2026 Civic\n\nTest,\n\nThanks for your online inquiry. The 2026 Honda Civic is a great choice. I’d be glad to set you up for a test drive, and I’ll have everything ready for you when you arrive.\n\nI have 1:00 PM or 1:45 PM today. Which works better?\n\nAgent Name';
const SIG = '\nAgent\nTest Store\n(555) 010-0100';
const D = '[LP SMS REFINE DIAG] ';

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const has = (nm) => run('typeof ' + nm + ' === "function"');
  const fn = (nm) => { if (!has(nm)) throw new Error(nm + ' is not in this build'); return run(nm); };
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const src = fs.readFileSync(f, 'utf8');

  console.log(' 1. the vehicle-first opener (_lpHouseGuard):');
  run('lastScrapedData = { autoLeadId: "3000000001", name: "Test Buyer", firstName: "Test", convState: "first-touch", history: "", context: "", lastInboundMsg: "" };');
  const hg = (s, ch) => quiet(() => fn('_lpHouseGuard')(s, ch || 'sms'));
  check('the 12/11 Audi text: "the 2026 Audi options are what I can check for you" -> "I can check the 2026 Audi options for you"',
    () => hg(AUDI).split('. ')[0], 'Test, I can check the 2026 Audi options for you');
  check('874\'s own example: "the Odyssey options are what we can check for you" -> "we can check the Odyssey options for you"',
    () => hg('Test, the Odyssey options are what we can check for you. Which trim are you leaning toward?'), 'Test, we can check the Odyssey options for you. Which trim are you leaning toward?');
  check('in an email, at the start of a line: "I\'ll have the 2027 Sportage ready for your visit."',
    () => hg('Hi Test,\n\nThe 2027 Sportage is what I’ll have ready for your visit. Would Saturday work?\n\nAgent Name', 'email'), 'Hi Test,\n\nI’ll have the 2027 Sportage ready for your visit. Would Saturday work?\n\nAgent Name');
  check('mid-message, with an adverb: "We can also compare the RAV4 trims in person."',
    () => hg('Thanks for reaching out. The RAV4 trims are what we can also compare in person.'), 'Thanks for reaching out. We can also compare the RAV4 trims in person.');
  check('control: a tail that does not read right with the vehicle moved ("get you numbers on") is left alone',
    () => hg('Test, the CR-V is what I can get you numbers on.'), 'Test, the CR-V is what I can get you numbers on.');
  check('control: no vehicle in the noun phrase ("the best part") is left alone',
    () => hg('The best part is what I can check for you.'), 'The best part is what I can check for you.');
  check('control: about the customer ("is what you asked about") and a negative ("can\'t promise") are left alone',
    () => [hg('The 2026 Seltos is what you asked about, and it is a great pick.'), hg('The Tacoma is what I can’t promise today.')],
    ['The 2026 Seltos is what you asked about, and it is a great pick.', 'The Tacoma is what I can’t promise today.']);

  console.log(' 2. the text rewrite\'s outcome, as a code:');
  const code = (m) => fn('_lpRefineOutcomeCode')(m);
  check('shipped, skipped and the 918 new-fact hold with each kind', () => [
    code(D + 'ran | 812ms | shipped:pass2\n    pass1: "x"\n    pass2: "y"'),
    code(D + 'skipped — no usable email to derive from'),
    code(D + 'kept the first pass — the rewrite said the car is here or ready ("is ready") but its presence is not confirmed; stated the color "heavy metal" (no color for this unit in the feed); stated AWD (its record: FWD); offered 3:15 -- it is in neither the first pass nor the email | 9ms\n    pass2 (not shipped): "Test, it is here"')
  ], ['shipped', 'skipped:no-email', 'held:new-fact:presence+color+drive+time']);
  check('the holds whose wording is built at run time', () => [
    code(D + 'kept the first pass — it named the CR-V (inquiry) and the rewrite dropped it | 4ms'),
    code(D + 'kept the first pass — the rewrite put the drive-out off ("once you come in") | 4ms'),
    code(D + 'kept the first pass — the rewrite dropped the offer they acted on ($409) | 4ms'),
    code(D + 'kept the first pass — the rewrite went back to the CR-V after the call moved them to the Pilot | 4ms'),
    code(D + 'kept the first pass — the rewrite counted our messages ("I\'ve reached out a few times") on a lead not at the step-back point | 4ms'),
    code(D + 'kept the first pass — timed out at 25s | 25001ms'),
    code(D + 'kept the first pass — the rewrite came back in Spanish'),
    code(D + 'kept the first pass — chip "shorter": the agent asked for it shorter | 4ms')
  ], ['held:click-path-model', 'held:otd-deferred', 'held:dropped-price', 'held:call-moved', 'held:step-back', 'held:timeout', 'held:spanish', 'held:chip']);
  check('quoted draft text never decides the code, and a line that is not an outcome is no code', () => [
    code(D + 'kept the first pass — the rewrite took up a question neither the email nor the first draft did ("Is the hold policy and Mastermind okay?") | 3ms'),
    code(D + 'the last customer message is a STOP keyword -- left out of the rewrite'),
    code('[LP HOUSE GUARD] sms: removed x')
  ], ['held:new-question', '', '']);
  const refine = async (p1, email, reply, d) => { sb.__reply = reply; sb.__d = d;
    run('window._leadProResolvedSigner = { firstName: "Agent", phone: "(555) 010-0100" }; window._leadProResolvedContext = { storeName: "Test Store" };'
      + 'window._lpRegenChipKey = ""; window._lpNoApptLeadId = ""; window._lpActiveProhibitions = []; window._lpRefineOutcome = "";'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function () { var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = () => {};
    try { await run('_lpRefineSms(' + JSON.stringify(p1) + ', ' + JSON.stringify(email) + ', globalThis.__d)'); } catch (e) { return 'THREW ' + e.message; } finally { sb.console.log = ol; }
    return run('window._lpRefineOutcome || ""'); };
  const CIV = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2026 Honda Civic', dealerId: '24399', convState: 'first-touch', history: '', context: '', _lpPresenceConfirmed: false };
  await acheck('a real run: the 12/11 Civic rewrite is held -> window._lpRefineOutcome is "held:new-fact:presence"', () => refine(CIVIC1 + SIG, CIVIC_EMAIL, CIVIC2 + SIG, CIV), 'held:new-fact:presence');
  await acheck('a real run: the same rewrite on a confirmed unit ships -> "shipped"', () => refine(CIVIC1 + SIG, CIVIC_EMAIL, CIVIC2 + SIG, Object.assign({}, CIV, { _lpPresenceConfirmed: true })), 'shipped');
  await acheck('a real run: no usable email -> "skipped:no-email"', () => refine(CIVIC1 + SIG, 'short', CIVIC2 + SIG, CIV), 'skipped:no-email');
  check('the feedback row carries it (meta.smsRewrite), and every generation starts it empty before the rewrite runs', () => quiet(() => {
    run('lastScrapedData = { autoLeadId: "3000000001", customerId: "4000000001", store: "Community Honda Lafayette", agent: "Agent Name", leadSource: "Test Source", convState: "first-touch" };'
      + 'window._lpRefineOutcome = "held:new-fact:color"; _lpFeedbackCaptureMeta();');
    const g = src.indexOf('async function generateAll'), r0 = src.indexOf("window._lpRefineOutcome = ''", g), rf = src.indexOf('await _lpRefineSms(', g);
    return [run('_lpFeedback.meta.smsRewrite'), g > 0 && r0 > g && r0 < rf];
  }), ['held:new-fact:color', true]);

  console.log(' 3. a row belongs to its own lead (the 12/11 voicemail):');
  const els = {};
  const el = (id) => els[id] = els[id] || { id, value: '', dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, addEventListener() {}, removeEventListener() {}, setAttribute() {}, focus() {} };
  ['output-sms', 'output-email', 'output-vm', 'regenStrip'].forEach(el);
  const _gid = sb.document.getElementById;
  sb.document.getElementById = (id) => els[id] || _gid(id);
  run('globalThis.__posts = []; fetch = function (u, o) { try { var b = JSON.parse((o && o.body) || "{}"); if (b && b.type === "feedback") globalThis.__posts.push(b); } catch (e) {} return Promise.resolve({ ok: true, json: function () { return Promise.resolve({}); } }); };');
  const A = '3000000001', B = '3000000002';
  const session = (lead) => quiet(() => {
    run('lastScrapedData = { autoLeadId: "' + lead + '", customerId: "4000000001", store: "Community Honda Baytown", agent: "Agent Name", leadSource: "Test Source", convState: "active-follow-up" };'
      + '_lpFeedbackReset(); _lpFeedbackCaptureMeta(); _lpFeedback.regenCount = 1; globalThis.__posts.length = 0;');
    els['output-sms'].value = 'Test, I can put together a cabin video of the 2027 Odyssey Touring. Would that be useful?\nAgent'; els['output-sms'].dataset.lpLeadId = lead;
    els['output-email'].value = 'Subject: Odyssey cabin video\n\nTest,\n\nI can put together a cabin video of the 2027 Odyssey Touring.\n\nAgent Name'; els['output-email'].dataset.lpLeadId = lead;
    els['output-vm'].value = ''; els['output-vm'].dataset.lpLeadId = '';
  });
  const load = (lead) => quiet(() => {
    run('try { clearFields(); } catch (e) {}');
    const d = { autoLeadId: lead, customerId: '4000000002', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', store: 'Community Honda Baytown', dealerId: '6191', convState: 'first-touch', history: '', context: '', leadSource: 'Test Source' };
    run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0; lastScrapedData = null;');
    sb.__d = d; try { run('lastScrapedData = globalThis.__d; populateFromData(globalThis.__d)'); } catch (e) {}
  });
  const vmOn = (lead) => { els['output-vm'].value = 'Hi Test, this is Agent with Test Store. Call me back at (555) 010-0100.'; els['output-vm'].dataset.lpLeadId = lead; };
  const posts = () => run('globalThis.__posts').map(p => [p.trigger, p.rating, (p.meta && p.meta.autoLeadId) || '']);
  check('the 12/11 shape: regenerated on lead A, next lead grabbed -> A\'s row is sent now, unsent ("down"), trigger "lead_changed"', () => {
    session(A); load(B); return posts(); }, [['lead_changed', 'down', A]]);
  check('...and it carries the drafts the grab cleared, marked as cleared, not an empty "final"', () => {
    const p = run('globalThis.__posts')[0] || {}; const dr = p.drafts || {};
    return [/cabin video of the 2027 Odyssey Touring/.test((dr.final || {}).sms || ''), /cabin video/.test((dr.final || {}).email || ''), (dr.onScreen || {}).sms, (dr.onScreen || {}).clearedByGrab === true]; },
    [true, true, 0, true]);
  check('...then a voicemail made and copied on lead B is credited to nobody: no second row, no "sent after a regenerate"', () => {
    vmOn(B); quiet(() => { if (has('_lpFeedbackOwnsDraft') && !run('_lpFeedbackOwnsDraft')(els['output-vm'], 'vm')) return; run('_lpFeedback.hasCopied = true; _lpFeedback.copiedAfterRegen = _lpFeedback.regenCount > 0; _lpFeedbackSend("copy_vm")'); });
    return posts(); }, [['lead_changed', 'down', A]]);
  check('a copy of a draft stamped for another lead is never credited to this row (the Copy button and a hand copy both ask)', () => {
    session(A); vmOn(B);
    const btn = src.slice(src.indexOf("// (v9.7.919) only when the draft copied was written for this row's lead"), src.indexOf("_lpFeedbackSend('copy_' + pane);") + 40);
    const man = src.slice(src.indexOf("_cpField.addEventListener('copy'"), src.indexOf("_lpFeedbackSend('copy_' + _cpPane + '_manual');"));
    return [quiet(() => fn('_lpFeedbackOwnsDraft')(els['output-vm'], 'vm')), /_lpFeedbackOwnsDraft\(field, pane\)/.test(btn), /_lpFeedbackOwnsDraft\(_cpField, _cpPane\)/.test(man)]; }, [false, true, true]);
  check('control: re-grabbing the SAME lead keeps the row open, and its own voicemail copy still counts', () => {
    session(A); load(A); vmOn(A);
    return [posts().length, !!run('_lpFeedback.generationId'), quiet(() => has('_lpFeedbackOwnsDraft') ? run('_lpFeedbackOwnsDraft')(els['output-vm'], 'vm') : true)]; }, [0, true, true]);
  check('control: a row that was already sent (copied) is not sent again when the next lead loads', () => {
    session(A); quiet(() => run('_lpFeedback.hasCopied = true;')); load(B); return posts().length; }, 0);
  sb.document.getElementById = _gid;
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
