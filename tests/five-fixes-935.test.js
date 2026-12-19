#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('five-fixes-935.test.js');
// (v9.7.935) FIVE FROM THE 12/17 REPORT. Owner, 12/17: "3129362229 there's only one car in inventory in budget. 3132185580 hours were
// completely wrong. Hours are 9-7 weekdays and 9-6 Sat. That should be in the rules. Fix the other issues accordingly", then "If the
// inventory is thin on budget then we should offer to come in and look at our options without naming budget."
// 1. HOURS (Audi Lafayette lead 3132185580): the email's "Audi Lafayette is open weekdays from 9:00 AM to 7:00 PM." went out as
//    "is open weekdays from 10:15 AM or 11:00 AM" -- the closing-hour guard read the hours as an offer. Stated hours are left to the
//    hours check, which drops a sentence nobody asked for, or only its hours clause beside a time offered; the period is kept.
// 2. BUDGET (Audi Lafayette lead 3129362229): a top price in the customer's words, and what on the lot is priced inside it. Thin:
//    no figure, invite them to look at our options. The text rewrite is told so, and one that names a figure does not ship.
// 3. WARM LINE FIRST (Honda Baytown TrueCar lead 3132454935): every first reach-out with two times opens on the warm line; the
//    TrueCar rule follows it; a rewrite that moves it out of the opening does not ship.
// 4. EXPAND (Honda Baytown lead 2104815319, Audi Lafayette lead 3125958829): a text that did not grow, or left its question in the
//    middle, is sent back once with the email beside it.
// 5. STALLED STOCK (Toyota Baytown leads 3130236308, 3130208636): a stalled follow-up on a model gets what is on the lot.
// Executes the shipped guards, populateFromData, buildUserPrompt, _lpBuildSmsRefinePrompt, _lpRefineSms and _lpExpandEnsure (worker
// stubbed). Placeholder data only.
//
// Usage: node tests/five-fixes-935.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: five-fixes-935.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const AM928 = CT(2026, 12, 17, 9, 28), PM3 = CT(2026, 12, 17, 15, 0);
const E = (day, clock, tag, title, body) => '[' + day + ' ' + clock + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = (d) => '[' + d + ' 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const U = (stock, veh, price, cond) => ({ stock, stockNum: stock, vin: 'TESTVIN' + stock, vehicle: veh, year: +veh.slice(0, 4), make: veh.split(' ')[1], model: veh.split(' ').slice(2).join(' '),
  condition: cond || 'new', certified: false, class: 'SUV', body: '4D Sport Utility', color: 'Gray', odometer: 5, daysOnLot: 10, price });
const BASE = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345',
  relationshipSignals: { unansweredQuestions: [] }, context: '', outboundSends: [] };
// 1. the 12/17 email, as the model wrote it before the guards
const AUDI_EMAIL = 'As your Audi Concierge, I\u2019ll keep your visit focused on this exact vehicle, and Audi Lafayette is open weekdays from 9:00 AM to 7:00 PM.\n\nWould you like to come see it?';
// 2. the budget lead
const BUDGET_SAY = 'Thanks for the info. I really can\u2019t go over $14,000 though.';
const BG_H = E('12/17/2026', '2:40 PM', 'CUSTOMER', 'Inbound Text Message', BUDGET_SAY) + E('12/16/2026', '10:00 AM', 'AGENT', 'Outbound Text Message', 'Test, the Envision is a great choice. Would you like to come see it?')
  + E('12/12/2026', '9:30 AM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'Price quote please.') + MARK('12/12/2026');
const BG_LEAD = (x) => Object.assign({}, BASE, { vehicle: '2021 Buick Envision', stockNum: '', vin: '', condition: 'Used', dealerId: '21135', store: 'Audi Lafayette',
  leadSource: 'Autotrader.Com - Dealer Price Quote Lead', convState: 'active-follow-up', leadAgeDays: 5, hasOutbound: true, hasCustomerReply: true, totalNoteCount: 8, lastInboundMsg: BUDGET_SAY,
  relationshipSignals: { unansweredQuestions: [], lastInboundAgeDays: 0 }, history: BG_H, conversationBrief: BG_H, autoLeadId: 'TEST935B' }, x || {});
const AUDI_THIN = [U('T0001', '2017 Chevrolet Malibu LT', 13500, 'used'), U('T0002', '2021 Buick Envision Preferred', 21900, 'used'), U('T0003', '2026 Audi Q5 Premium', 52000)];
const AUDI_MANY = AUDI_THIN.concat([U('T0004', '2016 Honda Civic LX', 12900, 'used'), U('T0005', '2017 Toyota Corolla LE', 13900, 'used'), U('T0006', '2015 Ford Escape SE', 11500, 'used')]);
// 3. the TrueCar lead
const TC_H = E('12/17/2026', '2:50 PM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'I still need pricing and an offer.') + MARK('12/17/2026');
const TC_LEAD = (x) => Object.assign({}, BASE, { vehicle: '2026 Honda Civic Hatchback Sport', stockNum: 'T0001', vin: 'TESTVINT0001', condition: 'New', dealerId: '6191', store: 'Community Honda Baytown',
  leadSource: 'Truecar/Extended Network', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 3, history: TC_H, conversationBrief: TC_H, autoLeadId: 'TEST935C' }, x || {});
const TC_SHIPPED = 'Test, I can get you pricing and an offer on the 2026 Civic Hatchback Sport. It\u2019s in stock, and I can have it ready for you to see and test-drive. Thanks for reaching out through TrueCar! Would 3:30 PM or 4:15 PM today work better?';
const TC_RIGHT = 'Test, thanks for reaching out through TrueCar about the 2026 Civic Hatchback Sport. It\u2019s here, and I can get you pricing and an offer. Would 3:30 PM or 4:15 PM today work better?';
const TC_EMAIL = 'Hi Test,\n\nThanks for reaching out through TrueCar about the 2026 Honda Civic Hatchback Sport. It is here, and I can get you pricing and an offer when you come in. I have 3:30 PM or 4:15 PM today. Which works better?\n\nAgent Name';
// 4. Expand
const EX_BEFORE = 'Test, I\u2019d be glad to check the current Ridgeline options and send you one comparable to consider. Are you still shopping for a Ridgeline?';
const EX_SAME = 'Test, I\u2019d be happy to check the current Ridgeline options and send you a comparable one to consider. Are you still shopping for a Ridgeline?';
const EX_EMAIL = 'Hi Test,\n\nI can check the current Ridgeline options and send you one comparable that is confirmed on the lot, so you can decide whether it fits what you are looking for. Are you still shopping for a Ridgeline?\n\nAgent Name';
const EX_GOOD = 'Test, I\u2019d be glad to check the current Ridgeline options and send you one comparable that is confirmed on the lot, so you can decide whether it fits what you are looking for. Are you still shopping for a Ridgeline?';
const EX_MID = 'Test, I can send the secure credit application so your financing details are ready for the next step, and I can walk you through what comes after. Are you considering the Accord or the Sonata? I will coordinate everything for you as your Concierge.';
const EX_MID_FIX = 'Test, I can send the secure credit application so your financing details are ready for the next step, and I can walk you through what comes after. I will coordinate everything for you as your Concierge. Are you considering the Accord or the Sonata?';
const SIG = '\nAgent';
// 5. stalled
const ST_H = E('12/15/2026', '10:00 AM', 'AGENT', 'Outbound Text Message', 'Test, I have been trying to reach you about the RAV4.') + E('12/15/2026', '9:30 AM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'Interested in a new RAV4.') + MARK('12/15/2026');
const ST_LEAD = (x) => Object.assign({}, BASE, { vehicle: '2026 Toyota RAV4', stockNum: '', vin: '', condition: 'New', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Digital Advertising-Facebook',
  convState: 'active-follow-up', leadAgeDays: 2, hasOutbound: true, hasCustomerReply: false, totalNoteCount: 5, history: ST_H, conversationBrief: ST_H, autoLeadId: 'TEST935S' }, x || {});
const RAV4S = [U('T0001', '2026 Toyota RAV4 XLE', 33000), U('T0002', '2026 Toyota RAV4 LE', 30000), U('T0003', '2026 Toyota RAV4 Hybrid XSE', 39000)];

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  sb.__NOW = AM928;
  vm.runInContext('(function(){ var RD = Date; function FD(){ var FIX = globalThis.__NOW; if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return globalThis.__NOW; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => vm.runInContext(e, sb);
  let logs = [];
  const quiet = (g) => { logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const feed = (id, units) => { run('_lpValueFactCache')[id] = { inv: { units }, vf: { incentives: [] }, fetchedAt: sb.__NOW - 5000, invSettledAt: sb.__NOW - 1000, _settled: true }; };
  const prompt = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = "";'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); });
  const fn = (n) => run('typeof ' + n + ' === "function" ? ' + n + ' : null');
  const call = (n, ...a) => { const g = fn(n); if (!g) throw new Error('no ' + n + ' in this build'); return g(...a); };

  console.log(' 1. hours stated are not a time offered (lead 3132185580, 9:28 AM):');
  sb.__L = { store: 'Audi Lafayette', dealerId: '21135', autoLeadId: 'TEST935H', lastInboundMsg: '', vehicle: '2026 Kia Sportage LX' }; run('lastScrapedData = globalThis.__L;');
  const render = (t) => quiet(() => call('_lpPastTimeGuard', call('_lpHouseGuard', t, 'email'), 'email'));
  check('the 12/17 email: the hours sentence nobody asked about goes whole; no slot is written over the hours', () => { const o = render(AUDI_EMAIL); return [o, /10:30|11:15|10:15|11:00/.test(o)]; },
    ['Would you like to come see it?', false]);
  check('...and the closing-hour guard alone leaves stated hours exactly as written', () => quiet(() => call('_lpClosingHourGuard', 'Audi Lafayette is open weekdays from 9:00 AM to 7:00 PM.', 'email')),
    'Audi Lafayette is open weekdays from 9:00 AM to 7:00 PM.');
  check('the same for "We\u2019re open today from 9 AM to 7 PM." and "9 AM - 7 PM" in the past-time guard (9 AM has passed)', () => quiet(() =>
    [call('_lpPastTimeGuard', 'We\u2019re open today from 9 AM to 7 PM.', 'sms'), call('_lpClosingHourGuard', 'Our hours today are 9 AM - 7 PM.', 'sms')]),
    ['We\u2019re open today from 9 AM to 7 PM.', 'Our hours today are 9 AM - 7 PM.']);
  check('a bare span of the day ("anytime 9 AM to 7 PM", "9 AM - 7 PM") is hours too, not an offer at the closing hour', () => quiet(() =>
    [call('_lpClosingHourGuard', 'Test, stop in anytime 9 AM to 7 PM.', 'sms'), call('_lpClosingHourGuard', 'Test, stop in anytime 9 AM - 7 PM.', 'sms')]),
    ['Test, stop in anytime 9 AM to 7 PM.', 'Test, stop in anytime 9 AM - 7 PM.']);
  check('hours beside a time offered: the hours clause goes, the offer stays', () => render('Audi Lafayette is open weekdays from 9 AM to 7 PM, and I have 10:30 AM or 11:15 AM open this morning.'),
    'I have 10:30 AM or 11:15 AM open this morning.');
  sb.__L = Object.assign({}, sb.__L, { lastInboundMsg: 'What are your hours this week?' }); run('lastScrapedData = globalThis.__L;');
  check('they asked about hours: the sentence stays whole and correct', () => render(AUDI_EMAIL), AUDI_EMAIL);
  sb.__L = Object.assign({}, sb.__L, { lastInboundMsg: '' }); run('lastScrapedData = globalThis.__L;');
  check('control: a time offered at the closing hour is still the engine\u2019s pair, and "I have ... open today" is still an offer', () => quiet(() =>
    [call('_lpClosingHourGuard', 'Would 10:15 AM or 7:00 PM work for you today?', 'sms'), call('_lpClosingHourGuard', 'I have 2:15 PM and 7:00 PM open today.', 'sms')]),
    ['Would 10:30 AM or 11:15 AM work for you today?', 'I have 10:30 AM or 11:15 AM open today.']);
  check('the period the clock took is put back ("come by at 7:00 PM." -> "come by at 10:30 AM.")', () => quiet(() => call('_lpClosingHourGuard', 'Test, come by at 7:00 PM.', 'sms')), 'Test, come by at 10:30 AM.');
  check('the rules carry the owner\u2019s hours: 9 to 7 weekdays, 9 to 6 Saturday, closed Sunday', () => { const h = run('STORE_HOURS["21135"]'); return [h.weekday, h.saturday, h.sunday]; }, ['9 AM - 7 PM', '9 AM - 6 PM', 'CLOSED']);

  console.log(' 2. their budget, and what is on the lot inside it (lead 3129362229):');
  sb.__NOW = PM3;
  const ceil = (body) => { const d = BG_LEAD({ lastInboundMsg: body, history: E('12/17/2026', '2:40 PM', 'CUSTOMER', 'Inbound Text Message', body) + MARK('12/12/2026') }); d.conversationBrief = d.history; const r = call('_lpPriceCeiling', d); return r ? r.max : null; };
  check('the reader: "can\u2019t go over $14,000", "my budget is 14k", "between 12k and 15k", "nothing over $18,500"', () =>
    [ceil(BUDGET_SAY), ceil('My budget is 14k for this one'), ceil('Looking for something between 12k and 15k'), ceil('Nothing over $18,500 please')], [14000, 14000, 15000, 18500]);
  check('...never a payment, a down payment, a trade value, mileage or a figure we quoted', () =>
    [ceil('I want to stay under $400 a month'), ceil('I can put $2,000 down max'), ceil('My trade is worth 14k at least'), ceil('Under 14k miles if possible'), ceil('You quoted me $14,000 but my budget is lower')], [null, null, null, null, null]);
  feed('21135', AUDI_THIN);
  const pB = prompt(BG_LEAD()), lgB = logs.slice();
  check('one car inside it (thin): no figure, never how little or that a car is over it, and the invitation is to look at our options', () =>
    [/\n\ud83d\udcb5 THEIR BUDGET: they told us the most they want to spend, and very little on our lot is priced inside it today\. Do NOT repeat their budget or any dollar figure, do not say how much or how little we have in that range, and never say a car is over it\. Offer for them to come in and look at our options together -- that is the reason for the visit\./.test(pB),
     /THEIR BUDGET[^\n]*14,000/.test(pB), lgB.some(l => /\[LP BUDGET DIAG\] they gave a top price; 1 unit\(s\) on the lot inside it -- thin/.test(l))], [true, false, true]);
  check('the text rewrite is told the same', () => { const r = quiet(() => { sb.__L = BG_LEAD(); run('lastScrapedData = globalThis.__L;'); return String(call('_lpBuildSmsRefinePrompt', 'Test, thanks for the note.', 'Hi Test,\n\nThank you for the note. I would be glad to show you our options when you come in. Would you like to come take a look?\n\nAgent Name', BG_LEAD())); });
    return /They told us their budget and very little on our lot is inside it: never repeat their budget or any dollar figure\. The text offers for them to come in and look at our options\./.test(r); }, true);
  feed('21135', AUDI_MANY);
  const pM = prompt(BG_LEAD());
  check('four inside it: say we have options in their range, never a price', () => /THEIR BUDGET: they told us the most they want to spend, and we have 4 units on our lot priced inside it today\. You may say we have options in their range\. Never quote a price\./.test(pM), true);
  feed('21135', AUDI_THIN);
  check('control: no top price in their words -> no budget block', () => /THEIR BUDGET/.test(prompt(BG_LEAD({ lastInboundMsg: 'Thanks for the info.', history: BG_H.replace(BUDGET_SAY, 'Thanks for the info.'), conversationBrief: BG_H.replace(BUDGET_SAY, 'Thanks for the info.') }))), false);

  console.log(' 3. the warm line opens every first reach-out (lead 3132454935):');
  feed('6191', [U('T0001', '2026 Honda Civic Hatchback Sport', 28000)]);
  const pT = prompt(TC_LEAD()), bT = (pT.match(/FIRST REACH-OUT — [A-Z ,]+:[^\n]*(?:\n(?:\d\.|-|\()[^\n]*)*/) || [''])[0];
  check('the order: the warm line first, right after their name, then their question, then the invitation and the two times', () =>
    [/\n1\. One warm line that shows you read their lead: [^\n]*\. It opens the message, right after their name\./.test(bT), /\n2\. Then answer anything they asked: a question in their inquiry is why they wrote, and it is answered here\./.test(bT),
     /\n- Never put the warm line after an answer, a fact about the car or a line about how they reached us: it opens the message\./.test(bT), /Answer anything they asked first/.test(bT)], [true, true, true, false]);
  // (v9.7.936) worded as a thank-you inside the warm line, never a reason (lead-words-936)
  check('the TrueCar rule follows the warm line instead of opening the message', () =>
    [/\n- MUST thank them for reaching out through TrueCar inside the warm line that opens the message \("thanks for reaching out through TrueCar, and great choice on \.\.\."; see FIRST REACH-OUT below\), never before it\. Never give it as the reason for anything else \(no "since you came through TrueCar"\)\./.test(pT), /- MUST thank them for reaching out through TrueCar in the opening\./.test(pT)], [true, false]);
  const vd = () => run('_lpLastVisitDecision = { level: 0, owner: "the FIRST REACH-OUT (two times, a warm invite; soft holds set aside)" };');
  check('the text rewrite: the warm line opens the text and the answer comes after it', () => { const r = quiet(() => { sb.__L = TC_LEAD(); run('lastScrapedData = globalThis.__L;'); vd(); return String(call('_lpBuildSmsRefinePrompt', TC_RIGHT, TC_EMAIL, TC_LEAD())); });
    return /No other question, and at most one exclamation point\. The warm line opens the text, right after their name; the answer to anything they asked comes after it\./.test(r); }, true);
  check('where the warm line sits: the 12/17 text "late", the right order "open", no warm line ""', () => [call('_lpWarmPlace', TC_SHIPPED), call('_lpWarmPlace', TC_RIGHT), call('_lpWarmPlace', 'Test, would 3:30 PM work?')], ['late', 'open', '']);
  const refine = async (reply, p1, lead) => { const out = []; sb.__reply = reply; sb.__d = lead || TC_LEAD();
    run('window._leadProResolvedSigner = { firstName: "Agent", phone: "(555) 010-0100" }; window._leadProResolvedContext = { storeName: "Test Honda" };'
      + 'window._lpRegenChipKey = ""; window._lpNoApptLeadId = ""; window._lpActiveProhibitions = [];'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function () { var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = (...x) => out.push(x.join(' '));
    let r; try { r = await run('_lpRefineSms(' + JSON.stringify(p1) + ', ' + JSON.stringify(lead === undefined ? TC_EMAIL : globalThis.__em || TC_EMAIL) + ', globalThis.__d)'); } catch (e) { r = 'THREW ' + e.message; }
    sb.console.log = ol; return { r: r === null ? null : (typeof r === 'string' && !/^THREW/.test(r) ? 'shipped' : r), out }; };
  quiet(() => { sb.__L = TC_LEAD(); run('lastScrapedData = globalThis.__L;'); prompt(TC_LEAD()); vd(); });
  await acheck('a rewrite that moved the warm line out of the opening does not ship: the first pass does, logged', async () => { const x = await refine(TC_SHIPPED, TC_RIGHT);
    return [x.r, x.out.some(l => /kept the first pass — the rewrite moved its warm line out of the opening; on a first reach-out the warm line opens/.test(l))]; }, [null, true]);
  await acheck('control: a rewrite that keeps it first ships', async () => (await refine(TC_RIGHT.replace('Would 3:30 PM or 4:15 PM today work better?', 'Which works better today, 3:30 PM or 4:15 PM?'), TC_RIGHT)).r, 'shipped');
  await acheck('control: not a first reach-out (a follow-up) -> the order is not held', async () => { run('_lpLastVisitDecision = { level: 0, owner: "the STALLED LEAD rule" };'); const x = await refine(TC_SHIPPED, TC_RIGHT); vd(); return x.r; }, 'shipped');
  feed('21135', AUDI_THIN);
  quiet(() => prompt(BG_LEAD()));
  await acheck('budget: a rewrite that names a dollar figure the first pass did not, does not ship', async () => {
    run('_lpLastVisitDecision = { level: 1, owner: "the STALLED LEAD rule" };');
    const x = await refine('Test, I hear you on keeping it under $14,000. We have some options I can show you. Would you like to come take a look?', 'Test, I hear you, and I would be glad to show you our options. Would you like to come take a look?', BG_LEAD());
    return [x.r, x.out.some(l => /kept the first pass — the rewrite named a dollar figure \("\$14,000"\); their budget is never repeated when little is inside it/.test(l))]; }, [null, true]);

  console.log(' 4. Expand that did not expand (leads 2104815319, 3125958829):');
  const ensure = async (raw, reply, o) => { o = o || {}; sb.__reply = reply; sb.__calls = []; sb.__d = Object.assign({ autoLeadId: '3000000001', name: 'Test Buyer' }, o.d || {});
    run('window._lpRegenChipKey = ' + JSON.stringify(o.chip || 'expand') + '; window._lpExpandOutcome = "";'
      + 'window._lpShorterFrom = ' + JSON.stringify(o.from === undefined ? { lead: '3000000001', body: EX_BEFORE, at: 1, key: 'expand' } : o.from) + ';'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function (u, opt) { globalThis.__calls.push(JSON.parse(opt.body));'
      + '  var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    if (!fn('_lpExpandEnsure')) return 'no _lpExpandEnsure in this build';
    const ol = sb.console.log; sb.console.log = () => {};
    let out; try { out = await run('_lpExpandEnsure(' + JSON.stringify(raw) + ', ' + JSON.stringify(o.email === undefined ? EX_EMAIL : o.email) + ', globalThis.__d)'); } finally { sb.console.log = ol; }
    return { out, code: run('window._lpExpandOutcome'), calls: sb.__calls.length, req: sb.__calls[0] || null }; };
  const _gid = sb.document.getElementById;
  check('Expand keeps the text on screen at the press, marked as Expand\u2019s', () => quiet(() => { if (!fn('_lpShorterArm')) return 'no _lpShorterArm in this build';
    run('lastScrapedData = { autoLeadId: "3000000001" };'); sb.document.getElementById = (id) => id === 'output-sms' ? { value: EX_BEFORE + SIG } : _gid(id);
    try { run('_lpShorterArm("expand")'); const fr = run('window._lpShorterFrom'); return fr ? [fr.body === EX_BEFORE, fr.lead, fr.key] : null; } finally { sb.document.getElementById = _gid; } }), [true, '3000000001', 'expand']);
  await acheck('control: Shorter will not cut against a text kept at an Expand press', async () => { if (!fn('_lpShorterEnsure')) return 'no _lpShorterEnsure in this build';
    sb.__calls = []; run('window._lpRegenChipKey = "shorter"; window._lpShorterOutcome = ""; window._lpShorterFrom = ' + JSON.stringify({ lead: '3000000001', body: EX_GOOD, at: 1, key: 'expand' }) + ';');
    const ol = sb.console.log; sb.console.log = () => {}; let out; try { out = await run('_lpShorterEnsure(' + JSON.stringify(EX_SAME + SIG) + ', { autoLeadId: "3000000001" })'); } finally { sb.console.log = ol; }
    return [out === EX_SAME + SIG, run('window._lpShorterOutcome'), sb.__calls.length]; }, [true, 'skipped:no-before', 0]);
  await acheck('THE 12/17 TEXT: 150 -> 149 is sent back once with the email and a floor, and the retry ships with the signature kept', async () => { const r = await ensure(EX_SAME + SIG, EX_GOOD); if (typeof r === 'string') return r;
    const u = r.req.contents[0].parts[0].text, sys = r.req.system_instruction.parts[0].text;
    return [r.calls, r.code, r.out === EX_GOOD + SIG, u.indexOf('THE EMAIL THAT IS GOING OUT:') > -1, u.indexOf('at least ' + Math.max(EX_BEFORE.length + 60, Math.round(EX_BEFORE.length * 1.5)) + ' characters') > -1,
      sys.indexOf('An email to this customer has ALREADY been written and is going out.') === 0]; }, [1, 'retried:shipped', true, true, true, true]);
  const grown = EX_GOOD + ' ' + 'I can also have the numbers ready for you.';
  await acheck('a text that grew, with its question last, ships as it came with no second call ("grew")', async () => { const r = await ensure(EX_GOOD + SIG, EX_GOOD); if (typeof r === 'string') return r; return [r.calls, r.code, r.out === EX_GOOD + SIG]; }, [0, 'grew', true]);
  await acheck('a text that grew but left its question in the middle (lead 3125958829) is sent back, and the retry with its question last ships', async () => { const r = await ensure(EX_MID + SIG, EX_MID_FIX, { from: { lead: '3000000001', body: 'Test, I can send the secure credit application. Are you considering the Accord or the Sonata?', at: 1, key: 'expand' },
    email: 'Hi Test,\n\nI can send the secure credit application so your financing details are ready for the next step, and I can walk you through what comes after. Are you considering the Accord or the Sonata?\n\nAgent Name' });
    if (typeof r === 'string') return r; return [r.calls, r.code, r.out === EX_MID_FIX + SIG]; }, [1, 'retried:shipped', true]);
  const keptE = async (reply) => { const r = await ensure(EX_SAME + SIG, reply); if (typeof r === 'string') return r; return [r.calls, r.code, r.out === EX_SAME + SIG]; };
  await acheck('a retry that is still not longer is not shipped', () => keptE(EX_SAME), [1, 'retried:kept:not-longer', true]);
  await acheck('a retry that adds a number found in neither the text nor the email is not shipped', () => keptE(EX_GOOD.replace('one comparable', 'one of the 3 comparable ones')), [1, 'retried:kept:new-number', true]);
  await acheck('a retry that puts something after its question is not shipped', () => keptE(EX_GOOD + ' I will keep an eye out for you.'), [1, 'retried:kept:question-not-last', true]);
  await acheck('control: Shorter pressed -> Expand does nothing; the text kept at a Shorter press is not Expand\u2019s', async () => {
    const a = await ensure(EX_SAME + SIG, EX_GOOD, { chip: 'shorter' }); const b = await ensure(EX_SAME + SIG, EX_GOOD, { from: { lead: '3000000001', body: EX_BEFORE, at: 1, key: 'shorter' } });
    return [a.calls, a.out === EX_SAME + SIG, b.calls, b.code]; }, [0, true, 0, 'skipped:no-before']);
  check('the Expand chip asks for its question last, the rewrite keeps it last, and the feedback row carries the outcome', () =>
    [/If it asks a question, that question is its last sentence: nothing comes after it \(v9\.7\.935\)\./.test(src), /\(k === 'expand' \? ' If it asks a question, the question stays its last sentence\.' : ''\)/.test(src),
     /expand: {10}String\(window\._lpExpandOutcome \|\| ''\)\.slice\(0, 40\)/.test(src), /rawSms = await _lpExpandEnsure\(rawSms, rawEmail, lastScrapedData\)/.test(src)], [true, true, true, true]);

  console.log(' 5. a stalled follow-up gives what is on the lot (lead 3130236308):');
  feed('6189', RAV4S);
  const pS = prompt(ST_LEAD()), lgS = logs.slice();
  check('two days, worked, no reply: the inventory answer lists the RAV4s on the lot, logged as a stalled give', () =>
    [/INVENTORY: \ud83d\udce6 WHAT WE HAVE IN THE 2026 RAV4 RIGHT NOW/.test(pS), /\n- In stock: 2026 RAV4 XLE \(Gray\); 2026 RAV4 LE \(Gray\); 2026 RAV4 Hybrid XSE \(Gray\)\./.test(pS),
     lgS.some(l => /\[LP WHAT WE HAVE DIAG\] asked:\(model\) \(stalled: give what is on the lot\)/.test(l))], [true, true, true]);
  check('control: they replied yesterday (not stalled) -> the old note, no inventory answer', () => /WHAT WE HAVE/.test(prompt(ST_LEAD({ hasCustomerReply: true, relationshipSignals: { unansweredQuestions: [], lastInboundAgeDays: 1 } }))), false);
  check('control: a lead one day old -> not stalled', () => /WHAT WE HAVE/.test(prompt(ST_LEAD({ leadAgeDays: 1 }))), false);
  check('control: a customer who left -> nothing', () => /WHAT WE HAVE/.test(prompt(ST_LEAD({ hasExitSignal: true }))), false);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
