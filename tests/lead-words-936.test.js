#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('lead-words-936.test.js');
// (v9.7.936) THREE FROM THE 12/18 REVIEW. Owner, 12/19: "Build it".
// 1. "THIS LEAD" NEVER REACHES A CUSTOMER (Kia Baytown lead 3132440798, on 931): the first draft said "The vehicle on this lead is ready
//    for you to see". Every text, email and voicemail now says "the vehicle you asked about", and "this lead" / "your lead" is their
//    inquiry. "lead time" and the verb are left alone.
// 2. TRUECAR IS A THANK-YOU, NEVER A REASON (Kia Baytown TrueCar lead 3132734505, on 935): "Since you came through TrueCar, would 1:00 PM
//    or 1:45 PM today work better?". The TrueCar and partner rules say to thank them inside the warm line and never to give it as a reason;
//    the text rewrite is told the same; a sentence that opens "Since you came through TrueCar," becomes "Thanks for reaching out through
//    TrueCar." in front of the rest, or loses the clause when the message already thanks them for TrueCar.
// 3. THE REWRITE'S COLOR CHECK READS THE LOT (12/18: 26 rewrites kept back for a color, 10 on 12/17): an email that names colors only in a
//    question ("Would you prefer the Gray XLE or the White LE?") did not count them as said, so a rewrite that wrote "We have a Gray XLE and
//    a White LE" was kept back though both are on the lot. On a lead with no unit of its own, a color on today's lot for its model is backed.
// Executes the shipped _lpAmericanSpelling (which every SMS, email and voicemail passes through), buildUserPrompt, _lpBuildSmsRefinePrompt,
// _lpRewriteNewFacts and _lpRefineSms (worker stubbed). Placeholder data only.
//
// Usage: node tests/lead-words-936.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: lead-words-936.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const AM1130 = CT(2026, 12, 18, 11, 30);
const E = (day, clock, tag, title, body) => '[' + day + ' ' + clock + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = (d) => '[' + d + ' 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const U = (stock, veh, color, cond) => ({ stock, stockNum: stock, vin: 'TESTVIN' + stock, vehicle: veh, year: +veh.slice(0, 4), make: veh.split(' ')[1], model: veh.split(' ').slice(2).join(' '),
  condition: cond || 'new', certified: false, class: 'SUV', body: '4D Sport Utility', color, odometer: 5, daysOnLot: 10, price: 30000 });
const BASE = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345',
  relationshipSignals: { unansweredQuestions: [] }, context: '', outboundSends: [] };
// 1. the 12/18 text (931), as the model wrote it
const LEAD_SMS = 'Test, thanks for reaching out on Facebook! The vehicle on this lead is ready for you to see, and we can look at a few options together to find the right fit. Would 6:15 or 7:00 work better?';
// 2. the 12/18 TrueCar drafts (935), as the model wrote them
const TC_SMS = 'Test, great choice on the 2027 Kia K5 LXS FWD! That exact gray K5 isn\u2019t in stock today, but I can show you other K5 options and appraise your trade in person for a real trade number. Since you came through TrueCar, would 1:00 PM or 1:45 PM today work better?\nAgent';
const TC_EMAIL = 'Subject: Your 2027 K5 options today\n\nTest,\n\nGreat choice on the 2027 Kia K5 LXS FWD. Since you came through TrueCar, I want to be upfront: that exact gray K5 isn\u2019t in stock today. I can show you the other K5 options.\n\nI have 1:00 PM or 1:45 PM today open. Which works better?\n\nAgent Name';
const TC_H = E('12/18/2026', '11:20 AM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'Please send pricing.') + MARK('12/18/2026');
const TC_LEAD = (x) => Object.assign({}, BASE, { vehicle: '2027 Kia K5 LXS FWD', stockNum: '', vin: '', condition: 'New', dealerId: '6190', store: 'Community Kia Baytown',
  leadSource: 'Truecar/Truecar', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 3, history: TC_H, conversationBrief: TC_H, autoLeadId: 'TEST936T' }, x || {});
const K5S = [U('T0001', '2027 Kia K5 LX', 'Gray'), U('T0002', '2027 Kia K5 GT-Line', 'White')];
// 3. the color keep
const RV_P1 = 'Test, we have a few 2026 RAV4s on the lot. Would you prefer the Gray XLE or the White LE?';
const RV_EMAIL = 'Hi Test,\n\nWe have a few 2026 RAV4s on the lot right now, so you have real choices. Would you prefer the Gray XLE or the White LE?\n\nAgent Name';
const RV_OUT = 'Test, we have a Gray XLE and a White LE on the lot right now. Which do you prefer?';
const RV_LEAD = (x) => Object.assign({}, BASE, { vehicle: '2026 Toyota RAV4', stockNum: '', vin: '', condition: 'New', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Digital Advertising-Facebook',
  convState: 'active-follow-up', leadAgeDays: 3, hasOutbound: true, hasCustomerReply: false, autoLeadId: 'TEST936R' }, x || {});
const RAV4S = [U('T0001', '2026 Toyota RAV4 XLE', 'Magnetic Gray Metallic'), U('T0002', '2026 Toyota RAV4 LE', 'Wind Chill Pearl White'), U('T0003', '2026 Toyota RAV4 SE', 'Ruby Flare Pearl')];

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  sb.__NOW = AM1130;
  vm.runInContext('(function(){ var RD = Date; function FD(){ var FIX = globalThis.__NOW; if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return globalThis.__NOW; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => vm.runInContext(e, sb);
  let logs = [];
  const quiet = (g) => { logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const feed = (id, units, stale) => { run('_lpValueFactCache')[id] = { inv: { units }, vf: { incentives: [] }, fetchedAt: sb.__NOW - 5000, invSettledAt: sb.__NOW - (stale ? 60000 : 1000), _settled: true }; };
  const prompt = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = "";'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); });
  const us = (t) => quiet(() => run('_lpAmericanSpelling(' + JSON.stringify(t) + ')'));

  console.log(' 1. "this lead" never reaches a customer (lead 3132440798):');
  check('the 12/18 text: "The vehicle on this lead is ready" -> "The vehicle you asked about is ready", logged', () => [us(LEAD_SMS), logs.some(l => /\[LP LEAD WORD DIAG\] 1 "lead" phrase\(s\) reworded/.test(l))],
    ['Test, thanks for reaching out on Facebook! The vehicle you asked about is ready for you to see, and we can look at a few options together to find the right fit. Would 6:15 or 7:00 work better?', true]);
  check('"the car on the lead", "the SUV from your lead", "the unit on this lead", "the one on this lead"', () =>
    [us('Test, the car on the lead is here.'), us('Test, the SUV from your lead is here.'), us('Test, the unit on this lead is here.'), us('Test, the one on this lead is here.')],
    ['Test, the car you asked about is here.', 'Test, the SUV you asked about is here.', 'Test, the vehicle you asked about is here.', 'Test, the one you asked about is here.']);
  check('"this lead" / "your lead" / "the lead you sent" are their inquiry, at a sentence start too', () =>
    [us('Test, I am following up on your lead.'), us('This lead came in this morning.'), us('Test, thanks for the lead you sent.')],
    ['Test, I am following up on your inquiry.', 'Your inquiry came in this morning.', 'Test, thanks for the inquiry you sent.']);
  check('control: "lead time", the verb, "leads" and "mislead" are left alone', () => {
    const t = 'The lead time on that trim is six weeks, and your lead time starts when you order. Let me lead you through it. Our sales leads team will not mislead you.'; return us(t) === t; }, true);

  console.log(' 2. TrueCar is a thank-you, never a reason (lead 3132734505):');
  check('the 12/18 text: "Since you came through TrueCar, would ..." -> "Thanks for reaching out through TrueCar. Would ...", logged', () =>
    [us(TC_SMS).split('\n')[0].endsWith('a real trade number. Thanks for reaching out through TrueCar. Would 1:00 PM or 1:45 PM today work better?'), logs.some(l => /\[LP SOURCE REASON DIAG\] 1 "since you came through TrueCar" clause/.test(l))],
    [true, true]);
  check('the 12/18 email: "Since you came through TrueCar, I want to be upfront" -> "Thanks for reaching out through TrueCar. I want to be upfront"', () =>
    us(TC_EMAIL).split('\n\n')[2], 'Great choice on the 2027 Kia K5 LXS FWD. Thanks for reaching out through TrueCar. I want to be upfront: that exact gray K5 isn\u2019t in stock today. I can show you the other K5 options.');
  check('right after their name it stays in the sentence; "Because you found us on TrueCar," and "As you reached out through TrueCar," too', () =>
    [us('Test, since you came through TrueCar, I can get you pricing today.'), us('Test, great choice! Because you found us on TrueCar, I have pricing ready.'), us('Hi Test,\n\nAs you reached out through TrueCar, here is what I can do.')],
    ['Test, thanks for reaching out through TrueCar. I can get you pricing today.', 'Test, great choice! Thanks for reaching out through TrueCar. I have pricing ready.', 'Hi Test,\n\nThanks for reaching out through TrueCar. Here is what I can do.']);
  check('already thanked for TrueCar: the reason clause just goes (no second thank-you), and of two such clauses only the first becomes one', () =>
    [us('Test, thanks for reaching out through TrueCar! Since you came through TrueCar, would 1:00 PM work?'), us('Test, since you came through TrueCar, would 1:00 PM work? Thank you for choosing TrueCar.'),
     us('Test, since you came through TrueCar, I can get you pricing. Since you came through TrueCar, would 1:00 PM work?')],
    ['Test, thanks for reaching out through TrueCar! Would 1:00 PM work?', 'Test, would 1:00 PM work? Thank you for choosing TrueCar.',
     'Test, thanks for reaching out through TrueCar. I can get you pricing. Would 1:00 PM work?']);
  check('control: Facebook, a "since" in mid-sentence (also at the start of the text), and a plain TrueCar thank-you are left alone', () => {
    const a = 'Test, since you reached out on Facebook, would 1 PM work?', b = 'I can check, since you came through TrueCar, what is available.', c = 'Test, thanks for reaching out through TrueCar!',
      e = 'Test, I can check, since you came through TrueCar, what is available.';
    return [us(a) === a, us(b) === b, us(c) === c, us(e) === e]; }, [true, true, true, true]);
  check('every SMS, email and voicemail passes through it (the three render sites call _lpAmericanSpelling)', () =>
    [/const smsText {3}= enforceSmsSig\([^\n]*_lpAmericanSpelling\(/.test(src), /const emailText = enforceEmailPhone\([^\n]*_lpAmericanSpelling\(/.test(src), /vmText = [^\n]*_lpAmericanSpelling\(vmText\)/.test(src)], [true, true, true]);
  feed('6190', K5S);
  const pT = prompt(TC_LEAD());
  check('the TrueCar rule on a first reach-out: thank them inside the warm line, never as a reason', () =>
    [/\n- MUST thank them for reaching out through TrueCar inside the warm line that opens the message \("thanks for reaching out through TrueCar, and great choice on \.\.\."; see FIRST REACH-OUT below\), never before it\. Never give it as the reason for anything else \(no "since you came through TrueCar"\)\./.test(pT),
     /MUST mention TrueCar/.test(pT)], [true, false]);
  const pP = prompt(TC_LEAD({ leadSource: 'Truecar/Lifecare' }));
  check('...and a TrueCar partner the same, by its name', () =>
    /\n- Thank them for coming through the Lifecare connection inside the warm line that opens the message \(see FIRST REACH-OUT below\), never before it\. Never give it as the reason for anything else \(no "since you came through Lifecare"\)\./.test(pP), true);
  check('the rule itself, where no first reach-out moves it: thank them in the opening, never as a reason', () =>
    [/'- MUST thank them for reaching out through TrueCar in the opening\. Never give it as the reason for anything else \(no "since you came through TrueCar"\)\.'/.test(src),
     /'- OPEN by thanking them for coming through the ' \+ tcPartner \+ ' connection\. Never give it as the reason for anything else \(no "since you came through ' \+ tcPartner \+ '"\)\.'/.test(src)], [true, true]);
  check('the text rewrite: keep TrueCar once, as a thank-you, never as a reason', () => { const r = quiet(() => { sb.__L = TC_LEAD(); run('lastScrapedData = globalThis.__L;');
    return String(run('_lpBuildSmsRefinePrompt(' + JSON.stringify('Test, thanks for reaching out through TrueCar, and great choice on the 2027 K5 LXS FWD! Would 1:00 PM or 1:45 PM today work better?') + ', ' + JSON.stringify(TC_EMAIL) + ', lastScrapedData)')); });
    return /The first draft names TrueCar \u2014 how this customer reached us\. Keep that mention in your version, once; it tells them we read what they sent\. Say it as a thank-you, never as the reason for anything else \(no "since you came through TrueCar"\)\./.test(r); }, true);

  console.log(' 3. the rewrite\u2019s color check reads the lot:');
  feed('6189', RAV4S);
  const nf = (p1, em, out, d) => quiet(() => { sb.__d = d; return run('_lpRewriteNewFacts(' + JSON.stringify(p1) + ', ' + JSON.stringify(out) + ', ' + JSON.stringify(em) + ', globalThis.__d)').filter(w => /color/.test(w)); });
  check('colors the email names only in a question, both on today\u2019s lot for the model: backed (not kept back)', () => nf(RV_P1, RV_EMAIL, RV_OUT, RV_LEAD()), []);
  check('control: a color not on the lot for that model is still kept back', () => nf(RV_P1, RV_EMAIL, RV_OUT.replace('White LE', 'Blue LE'), RV_LEAD()), ['stated the color "blue" (no color for this unit in the feed)']);
  check('control: a word inside a paint name is not a color on the lot ("Ruby Flare" is not "red"; "tan" is not in "Titanium")', () => {
    feed('6189', RAV4S.concat([U('T0004', '2026 Toyota RAV4 Limited', 'Titanium Glow')]));
    const r = nf(RV_P1, RV_EMAIL, 'Test, we have a red SE and a tan Limited on the lot. Which do you prefer?', RV_LEAD()); feed('6189', RAV4S); return r.length; }, 2);
  check('control: a lead with its own unit is held to that unit\u2019s paint, not the lot', () => nf(RV_P1, RV_EMAIL, RV_OUT, RV_LEAD({ stockNum: 'T0009', vin: 'TESTVINT0009' })).length > 0, true);
  check('control: another model\u2019s colors do not count (a Corolla lead, RAV4s on the lot)', () => nf(RV_P1.replace(/RAV4s?/g, 'Corolla'), RV_EMAIL.replace(/RAV4s?/g, 'Corolla'), RV_OUT, RV_LEAD({ vehicle: '2026 Toyota Corolla' })).length, 2);
  check('control: a used lead, new units on the lot -> not backed', () => nf(RV_P1, RV_EMAIL, RV_OUT, RV_LEAD({ condition: 'Used', vehicle: '2022 Toyota RAV4' })).length, 2);
  check('control: inventory in hand from before this grab (not re-checked) -> not backed', () => { feed('6189', RAV4S, true); const r = nf(RV_P1, RV_EMAIL, RV_OUT, RV_LEAD()).length; feed('6189', RAV4S); return r; }, 2);
  const refine = async (reply, p1, em, lead) => { const out = []; sb.__reply = reply; sb.__d = lead;
    run('window._leadProResolvedSigner = { firstName: "Agent", phone: "(555) 010-0100" }; window._leadProResolvedContext = { storeName: "Test Toyota" };'
      + 'window._lpRegenChipKey = ""; window._lpNoApptLeadId = ""; window._lpActiveProhibitions = []; _lpLastVisitDecision = { level: 1, owner: "the STALLED LEAD rule" }; _lpLastBudget = null; _lpLastFrNotHere = "";'
      + 'lastScrapedData = globalThis.__d;'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function () { var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = (...x) => out.push(x.join(' '));
    let r; try { r = await run('_lpRefineSms(' + JSON.stringify(p1) + ', ' + JSON.stringify(em) + ', globalThis.__d)'); } catch (e) { r = 'THREW ' + e.message; }
    sb.console.log = ol; return { r, out }; };
  await acheck('end to end: that rewrite now ships instead of the first draft', async () => { const x = await refine(RV_OUT, RV_P1, RV_EMAIL, RV_LEAD());
    return [typeof x.r === 'string' && /Gray XLE and a White LE/.test(x.r), x.out.some(l => /kept the first pass[^\n]*color/i.test(l))]; }, [true, false]);
  await acheck('control: a rewrite naming a color not on the lot is still kept back, logged', async () => { const x = await refine(RV_OUT.replace('White LE', 'Blue LE'), RV_P1, RV_EMAIL, RV_LEAD());
    return [x.r, x.out.some(l => /stated the color "blue"/.test(l))]; }, [null, true]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
