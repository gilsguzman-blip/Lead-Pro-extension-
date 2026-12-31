#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('warm-invite-904.test.js');
// (v9.7.904) THE FIRST REACH-OUT IS A WARM INVITE WITH TWO TIMES, WORDED BY LEAD SOURCE. Owner, 12/4: "change it back to the first reach out
// with two appointment times asked but I want to preface it and present it in a certain way ... warm and inviting and personable like a real
// person interacting ... Each lead source will have to have this approach built in." Rulings ("keep your suggestions"): "top-dollar" only on a
// KBB / Instant Cash Offer lead, otherwise "the most we can for it"; one exclamation point at most; a customer a long way off keeps the light
// invite with no times; no buying-journey question on the first touch. Builds the prompt and the text rewrite. Placeholder data only.
//
// Usage: node tests/warm-invite-904.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: warm-invite-904.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const NOW = CT(2026, 12, 4, 13, 0);
const E = (day, clock, tag, title, body) => '[' + day + ' ' + clock + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = '[12/04/2026 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const NEW = (body) => E('12/04/2026', '12:50 PM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', body || 'I am interested in this vehicle.') + MARK;
const LEAD = (x, h) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2026 Honda CR-V EX', condition: 'New', dealerId: '6191',
  store: 'Community Honda Baytown', leadSource: 'Honda.com', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 3, phone: '(555) 010-0199',
  email: 'test@example.com', customerZip: '12345', relationshipSignals: { unansweredQuestions: [] }, conversationBrief: h || NEW(), history: h || NEW(), context: '', autoLeadId: 'TEST017S', outboundSends: [] }, x || {});
const EMAIL = 'Hi Test,\n\nI saw you started your deal on the CR-V EX. Let’s get you in for a test drive. I have 2:15 and 3:30 open today. Which works better?\n\nAgent Name';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  vm.runInContext('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => { try { return vm.runInContext(e, sb); } catch (x) { return undefined; } };
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const prompt = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = "";'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); });
  const block = (p) => (p.match(/FIRST REACH-OUT — [A-Z ,]+:[^\n]*(?:\n(?:\d\.|-|\()[^\n]*)*/) || [''])[0];

  console.log(' the warm invite with two times:');
  const p1 = prompt(LEAD({ leadSource: 'Hds Dr Lead - Gubagoo - Drs Digital Retailing' }));
  check('Click & Go with a car: acknowledge the first steps, invite to a test drive and go over options, then two times', () =>
    [/FIRST REACH-OUT — WARM INVITE WITH TWO TIMES/.test(p1), /One warm line that shows you read their lead: they have already taken the first steps on their deal online/.test(p1),
     /A warm invitation that follows from it: come in for a test drive of the 2026 Honda CR-V EX and go over their options together\./.test(p1), /4\. Two specific appointment times from the SUGGESTED APPOINTMENT TIMES/.test(p1)], [true, true, true, true]);
  check('...the visit decision gives the two times (the first reach-out, soft holds set aside), and the light invite is gone', () =>
    [/VISIT DECISION FOR THIS MESSAGE: this is our first reach-out on this lead and they are close by[^\n]*close with two specific appointment times/.test(p1), /LIGHT VISIT INVITE, NO TIMES/.test(p1)], [true, false]);
  check('...no buying-journey question, one exclamation point at most, and a hold still wins over the times', () =>
    [/The time choice is the close\. No other question/.test(p1), /At most one exclamation point in the whole message\./.test(p1), /If the VISIT DECISION line in this prompt holds the visit back, it wins over step 4/.test(p1)], [true, true, true]);
  const pC = prompt(LEAD({ leadSource: 'Gubagoo Virtual Retailing', vehicle: '', stockNum: '', vin: '' }));
  check('Click & Go with no car picked: find the right one together', () => /A warm invitation that follows from it: come by so you can find the right one together and go over their options\./.test(pC), true);
  const pK = prompt(LEAD({ leadSource: 'Kbb Ico Kelley Blue Book', vehicle: '2019 Chevrolet Silverado 1500' }));
  check('KBB Instant Cash Offer: the initial offer, then an in-person appraisal for a top-dollar offer', () =>
    [/they received their initial offer or estimate on their Chevrolet Silverado 1500/.test(pK), /come in for a quick in-person appraisal so we can get them a top-dollar offer -- never promise a number/.test(pK)], [true, true]);
  const pT = prompt(LEAD({ leadSource: 'Tradepending', vehicle: '2018 Toyota Highlander' }));
  check('another trade source (TradePending): "the most we can for it", not "top-dollar"', () =>
    [/so we can get them the most we can for it/.test(pT), /top-dollar/.test(block(pT))], [true, false]);
  const pF = prompt(LEAD({ leadSource: 'Facebook' }));
  check('Facebook: thanks for reaching out on Facebook', () => /One warm line that shows you read their lead: thanks for reaching out on Facebook about the 2026 Honda CR-V EX/.test(pF), true);
  const pI = prompt(LEAD({ leadSource: 'Gubagoo Virtual Retailing', vehicle: '2027 Toyota Tundra SR5', stockNum: '', vin: 'TESTVIN0000000001', isInTransit: true, dealerId: '6189', store: 'Community Toyota Baytown' }));
  check('a car on its way: never a test drive -- go over the details so it is ready when it arrives', () =>
    [/say once, plainly, that the 2027 Toyota Tundra SR5 is on its way to us and that we can reserve it for them before it gets here\. It cannot be seen or driven yet: invite them to come in and go over the details so it is all ready when it arrives/.test(pI), /come in for a test drive/.test(block(pI))], [true, false]);
  const pA = prompt(LEAD({ leadSource: 'Gubagoo - Online Dr', dealerId: '21135', store: 'Audi Lafayette', vehicle: '2026 Audi Q5 Premium' }));
  check('Audi: the visit is with their Brand Specialist', () => /with their Audi Brand Specialist, by name if one is named in this prompt/.test(pA), true);

  console.log(' a customer a long way off keeps the light invite:');
  const FAR_ZIP = (run('Object.keys(ZIP3_CENTROIDS).filter(function (z) { return (_customerDistanceMiles("6191", z + "01") || 0) > LP_VISIT_RADIUS_MILES; })[0]') || '') + '01';
  const pD = prompt(LEAD({ customerZip: FAR_ZIP }));
  check('more than 75 miles out (a ZIP beyond the visit radius): the light invite with no times, not the warm two-times block', () => [/FIRST REACH-OUT — LIGHT VISIT INVITE, NO TIMES/.test(pD), /WARM INVITE WITH TWO TIMES/.test(pD)], [true, false]);
  check('control: a follow-up (our second message) gets no first-reach-out block', () =>
    /FIRST REACH-OUT/.test(prompt(LEAD({ convState: 'active-follow-up', hasOutbound: true, leadAgeDays: 4 }, E('12/02/2026', '10:00 AM', 'AGENT', 'Outbound Text Message', 'Test, thanks for asking about the CR-V EX. Is it still on your list?') + E('12/01/2026', '9:30 AM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'I am interested in the CR-V EX.') + '[12/01/2026 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n'))), false);

  console.log(' the text rewrite:');
  sb.__L = LEAD(); run('lastScrapedData = globalThis.__L; _lpLastVisitDecision = { level: 0, owner: "the FIRST REACH-OUT (two times, a warm invite; soft holds set aside)" };');
  const r = quiet(() => String(run('_lpBuildSmsRefinePrompt')('Test, the CR-V EX is here.', EMAIL, LEAD())));
  check('the text keeps the warm line and ends on the same two times, one exclamation point at most', () =>
    /keep the email\\?'s warm line about what they did[^']*end on the same two times the email offers, as a simple choice\. No other question, and at most one exclamation point\./.test(r) || /keep the email's warm line about what they did[^\n]*end on the same two times the email offers, as a simple choice\. No other question, and at most one exclamation point\./.test(r), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
