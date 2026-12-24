#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('warm-not-here-934.test.js');
// (v9.7.934) THE WARM LINE OPENS, THEN THE NEWS THAT THE CAR IS NOT IN STOCK. Kia Baytown lead 3132455325 (log457, 12/17, on 933): a
// TrueCar lead on a 2027 Seltos Hybrid S FWD, first reach-out, none of that trim on the lot and ten Seltos in other trims. The first
// reach-out's order began "1. Answer anything they asked first", so the draft opened on the news, and the text rewrite added its own
// "Great choice on the Seltos!" after it. Owner, 12/17: "Great choice on the Seltos should open the message then transition to not being
// available." Now, when WHAT WE HAVE says the car they asked about is NONE in stock, the warm line opens, the news follows once with what
// we have, the invitation is to the other options, and the two times close; the TrueCar rule that said to OPEN with the partner now puts
// the partner right after the warm line; the text rewrite is told the same order, and a rewrite that puts its warm line after the news
// does not ship. Executes the shipped populateFromData, buildUserPrompt, _lpWhatWeHave, _lpBuildSmsRefinePrompt, _lpWarmAfterNotHere
// and _lpRefineSms (worker stubbed). Placeholder data only.
//
// Usage: node tests/warm-not-here-934.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: warm-not-here-934.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const NOW = CT(2026, 12, 17, 11, 0);
const E = (day, clock, tag, title, body) => '[' + day + ' ' + clock + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = '[12/17/2026 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const NEW = E('12/17/2026', '10:50 AM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'I am interested in this vehicle.') + MARK;
const U = (stock, trim, color) => ({ stock, stockNum: stock, vin: 'TESTVIN' + stock, vehicle: '2027 Kia Seltos ' + trim, year: 2027, make: 'Kia', model: 'Seltos ' + trim,
  condition: 'new', certified: false, class: 'SUV', body: '4D Sport Utility', color, odometer: 5, daysOnLot: 10, price: 30000 });
const OTHER_TRIMS = [U('K0001', 'LX', 'Snow White Pearl'), U('K0002', 'LX', 'Gravity Gray'), U('K0003', 'S', 'Snow White Pearl'), U('K0004', 'EX', 'Gravity Gray'), U('K0005', 'SX', 'Fusion Black')];
const WITH_TRIM = OTHER_TRIMS.concat([U('K0006', 'Hybrid S FWD', 'Snow White Pearl')]);
const LEAD = (x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Kia Seltos Hybrid S FWD', condition: 'New',
  stockNum: '', vin: '', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Truecar/Lifecare', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false,
  hasCustomerReply: false, totalNoteCount: 3, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345', relationshipSignals: { unansweredQuestions: [] },
  conversationBrief: NEW, history: NEW, context: '', autoLeadId: 'TEST934A', outboundSends: [] }, x || {});
// The 12/17 shapes, with a placeholder name.
const SHIPPED = 'Test, the 2027 Seltos Hybrid S FWD isn\u2019t in stock today, but we have other Seltos options to look at. Great choice on the Seltos! I can also go over the Lifecare benefit through TrueCar. I have 2:15 and 3:30 open today. Which works better?';
const RIGHT = 'Test, great choice on the Seltos! The 2027 Seltos Hybrid S FWD isn\u2019t in stock today, but we have other Seltos options to look at, and I can go over the Lifecare benefit through TrueCar. I have 2:15 and 3:30 open today. Which works better?';
const EMAIL = 'Hi Test,\n\nGreat choice on the Seltos. The 2027 Seltos Hybrid S FWD is not in stock today, but we have other Seltos trims here to look at. I have 2:15 and 3:30 open today. Which works better?\n\nAgent Name';

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  vm.runInContext('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => { try { return vm.runInContext(e, sb); } catch (x) { return undefined; } };
  const feed = (units) => { run('_lpValueFactCache')['6190'] = { inv: { units: units }, vf: { incentives: [] }, fetchedAt: NOW - 5000, invSettledAt: NOW - 1000, _settled: true }; };
  let logs = [];
  const quiet = (g) => { logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const prompt = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = "";'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); });
  const block = (p) => (p.match(/FIRST REACH-OUT — [A-Z ,]+:[^\n]*(?:\n(?:\d\.|-|\()[^\n]*)*/) || [''])[0];
  const www = (d) => quiet(() => { sb.__L = d; const r = run('_lpWhatWeHave(globalThis.__L)'); return r ? r.none : 'null'; });

  console.log(' 1. lead 3132455325: the trim they asked about is NONE in stock:');
  feed(OTHER_TRIMS);
  check('WHAT WE HAVE marks it: none is true with only other trims on the lot, false with their trim here', () => { const a = www(LEAD()); feed(WITH_TRIM); const b = www(LEAD()); feed(OTHER_TRIMS); return [a, b]; }, [true, false]);
  const p1 = prompt(LEAD()), b1 = block(p1), lg1 = logs.slice();
  check('the first reach-out says the exact one is not in stock and gives the new order', () =>
    [/^FIRST REACH-OUT — WARM INVITE WITH TWO TIMES:[^\n]*The exact one they asked about is not in stock today \(see the INVENTORY line\)\. Build it in this order:/.test(b1),
     /\n1\. Open with one warm line that shows you read their lead: great choice on the 2027 Kia Seltos Hybrid S FWD\. It comes first, right after their name, before any news about stock;/.test(b1),
     /\n2\. Then, once and plainly, what the INVENTORY line says: that exact one is not in stock today, and what we do have instead\./.test(b1),
     /\n1\. Answer anything they asked first/.test(b1)], [true, true, true, false]);
  check('...the invitation is to the other options, never to the car that is not here, and the two times close', () =>
    [/\n3\. A warm invitation that follows from it: come take a look at the other options\. Never invite them to see or drive the exact one they asked about: it is not here\./.test(b1),
     /\n4\. Two specific appointment times from the SUGGESTED APPOINTMENT TIMES/.test(b1), /\n- Never put the warm line after the news that it is not in stock\./.test(b1)], [true, true, true]);
  check('...one block only, the INVENTORY line still says NONE, and the decision is logged', () =>
    [(p1.match(/FIRST REACH-OUT — /g) || []).length, /- The 2027 Seltos Hybrid S: NONE in stock today\./.test(p1),
     lg1.some(l => /\[LP FIRST REACH-OUT DIAG\] the car they asked about is not in stock -- the warm line opens, then the news, then what we have \(owner, 12\/17\)/.test(l))], [1, true, true]);
  // (v9.7.936) worded as a thank-you inside the warm line, never a reason (lead-words-936)
  check('the TrueCar partner rule no longer says to OPEN with Lifecare: it follows the warm line', () =>
    [/\n- Thank them for coming through the Lifecare connection inside the warm line that opens the message \(see FIRST REACH-OUT below\), never before it\. Never give it as the reason for anything else \(no "since you came through Lifecare"\)\./.test(p1), /- OPEN by thanking them for coming through the Lifecare connection\./.test(p1)], [true, false]);
  check('...and on a plain TrueCar lead, TrueCar is mentioned early, right after the warm line', () => {
    const p = prompt(LEAD({ leadSource: 'Truecar' }));
    return [/\n- MUST thank them for reaching out through TrueCar inside the warm line that opens the message \("thanks for reaching out through TrueCar, and great choice on \.\.\."; see FIRST REACH-OUT below\), never before it\. Never give it as the reason for anything else \(no "since you came through TrueCar"\)\./.test(p), /- MUST thank them for reaching out through TrueCar in the opening\./.test(p)]; }, [true, false]);

  console.log(' 2. controls:');
  feed(WITH_TRIM);
  const p2 = prompt(LEAD()), b2 = block(p2);
  // (v9.7.935) the general order now opens on the warm line too, and the TrueCar partner follows it there as well (warm-first-935)
  check('their trim is here: not this order, but the general one (warm line first since 935), and Lifecare follows the warm line', () =>
    [/\n1\. One warm line that shows you read their lead: great choice on the 2027 Kia Seltos Hybrid S FWD\. It opens the message/.test(b2), /not in stock today \(see the INVENTORY line\)/.test(b2), /- OPEN by thanking them for coming through the Lifecare connection\./.test(p2), run('_lpLastFrNotHere')], [true, false, false, '']);
  feed(OTHER_TRIMS);
  const pF = prompt(LEAD({ leadSource: 'FullPath', fullpathConversion: 'By: System CONVERTED ON: Nurture Landing Page 2027 Kia Seltos Hybrid S FWD Lead Details: Click here to view complete lead information ( dashboard.example.com%2fleads... )' }));
  check('they acted on our marketing (FullPath): the 12/13 marketing order stands, not this one', () =>
    [/Never "you asked about"/.test(block(pF)), /The exact one they asked about is not in stock today/.test(pF), run('_lpLastFrNotHere')], [true, false, '']);
  check('a follow-up (our second message) gets no first-reach-out block', () =>
    /FIRST REACH-OUT/.test(prompt(LEAD({ convState: 'active-follow-up', hasOutbound: true, leadAgeDays: 4, history: E('12/15/2026', '10:00 AM', 'AGENT', 'Outbound Text Message', 'Test, thanks for asking about the Seltos. Is it still on your list?') + E('12/14/2026', '9:30 AM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'I am interested in the Seltos.') + '[12/14/2026 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n', conversationBrief: '' }))), false);

  console.log(' 3. the text rewrite is told the same order:');
  const rp = (d) => quiet(() => { sb.__L = d; run('lastScrapedData = globalThis.__L; _lpLastVisitDecision = { level: 0, owner: "the FIRST REACH-OUT (two times, a warm invite; soft holds set aside)" };');
    return String(run('_lpBuildSmsRefinePrompt')(SHIPPED, EMAIL, d)); });
  prompt(LEAD());
  check('after the not-in-stock first reach-out: the warm line opens the text and the news follows it', () =>
    /end on the same two times the email offers, as a simple choice\. No other question, and at most one exclamation point\. The warm line opens the text, right after their name, and the news that the exact one they asked about is not in stock comes after it -- never the other way around\./.test(rp(LEAD())), true);
  feed(WITH_TRIM); prompt(LEAD()); feed(OTHER_TRIMS);
  check('control: after a prompt with their trim in stock, that sentence is gone (the 904 line is unchanged)', () => { const r = rp(LEAD()); return [/never the other way around/.test(r), /This is our first reach-out on the lead: answer anything they asked, keep the email/.test(r)]; }, [false, true]);

  console.log(' 4. the check that reads the order:');
  const wan = (t) => run('_lpWarmAfterNotHere')(t);
  check('the 12/17 text: the warm line after the news is found; the right order is not', () => [wan(SHIPPED), wan(RIGHT)], ['Great choice', '']);
  check('other ways to say it: "do not have one in stock ... thanks for asking"; "out of stock ... nice pick"', () =>
    [wan('Test, we do not have that trim in stock right now. Thanks for asking about it!'), wan('Test, that color is out of stock this week. Nice pick though.')], ['Thanks for asking', 'Nice pick']);
  check('not news about stock: "I don\u2019t have the numbers yet ... thanks for checking in" is not caught', () => wan('Test, I don\u2019t have the numbers yet. Thanks for checking in!'), '');

  console.log(' 5. a rewrite that puts the warm line after the news does not ship (worker stubbed):');
  const refine = async (reply, p1x) => { const out = []; sb.__reply = reply; sb.__d = LEAD();
    run('window._leadProResolvedSigner = { firstName: "Agent", phone: "(555) 010-0100" }; window._leadProResolvedContext = { storeName: "Test Kia" };'
      + 'window._lpRegenChipKey = ""; window._lpNoApptLeadId = ""; window._lpActiveProhibitions = [];'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function () { var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = (...x) => out.push(x.join(' '));
    let r; try { r = await run('_lpRefineSms(' + JSON.stringify(p1x || RIGHT) + ', ' + JSON.stringify(EMAIL) + ', globalThis.__d)'); } catch (e) { r = 'THREW ' + e.message; }
    sb.console.log = ol; return [r === null ? null : (r === undefined ? 'undefined' : 'shipped'), out.some(l => /kept the first pass — the rewrite put its warm line \("Great choice"\) after the news that the car is not in stock; the warm line opens/.test(l))]; };
  prompt(LEAD());
  { const r = await refine(SHIPPED); check('the first pass had the warm line first and the rewrite moved it after the news: the first pass ships, logged', () => r, [null, true]); }
  { const r = await refine(RIGHT.replace('2:15 and 3:30 open today', '2:15 or 3:30 today')); check('control: a rewrite that keeps the warm line first ships', () => r, ['shipped', false]); }
  { const r = await refine(SHIPPED, SHIPPED.replace('Which works better?', 'Which works best?')); check('control: a first pass that already had it after the news is not held to more', () => r, ['shipped', false]); }
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
