#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('sold-pivot-923.test.js');
// (v9.7.923) THE SOLD PIVOT FOLLOWS THE FIRST-TOUCH INCENTIVE HOLD, AND THE THANK-YOU COMES BEFORE THE NEWS. Kia Baytown lead
// 3129550094 (log448, on 922). The sold log held the Telluride LX back and the message told the customer it sold, but:
//   (1) the sold pivot led with "$750 Owner Loyalty Bonus (current Kia owners)" on a first touch, while the same log said
//       "[LP INCENTIVE DIAG] suppressed -- first-touch, no customer-asked override matched". The pivot runs before that gate and
//       never asked it. NEW _lpIncentiveFirstTouchHold gives the gate's answer in one call (first touch, the customer asked,
//       three outreaches on this lead, only the automated assistant has written, the customer is waiting on us); the pivot
//       names the alternative with no price while the hold is on. A rate question in their newest message counts as asking.
//   (2) the text rewrite put "Thanks for reaching out on Facebook." after "has sold". The rewrite is told the order (name, warm
//       line, the sale, the alternative), and a rewrite that thanks them after the sale, where the first pass did not, does not ship.
// Runs the real sold filter, populateFromData, the gate's own code beside the new helper, _lpBuildSmsRefinePrompt and
// _lpRefineSms (worker stubbed). Placeholder data only.
//
// Usage: node tests/sold-pivot-923.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: sold-pivot-923.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } check(name, () => got, want); }
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const NOW = CT(2026, 12, 13, 10, 30);
const DAY = 86400000;
const MARK = '[12/10/2026 10:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const BOT = { ms: NOW - 3 * DAY, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride.' };
// Dates far enough apart that the transcript's local-time stamps order the same way in any time zone.
const HUMAN_OLD = { ms: NOW - 2 * DAY, title: 'Outbound Text Message', body: 'By: Agent Name\nTest, the Telluride LX is a great pick. When works to see it?' };
const HUMAN_NEW = { ms: NOW - 30 * 60000, title: 'Outbound Text Message', body: 'By: Agent Name\nTest, the Telluride LX is a great pick. When works to see it?' };
const CUST = (msg, when) => '[' + when + '] [CUSTOMER] Inbound Text Message\n  ' + msg + '\n';
const U = (model, color, price, n) => ({ vehicle: '2027 Kia ' + model, year: 2027, make: 'Kia', model, color, interior: 'Black Cloth', condition: 'new', class: 'SUV', drive: 'FWD',
  stock: 'K000' + n, stockNum: 'K000' + n, vin: '', price, daysOnLot: 5 + n });
const KIA = [U('Telluride LX', 'Glacial White Pearl', 40565, 1), U('Telluride LX', 'Panthera Metal', 41070, 2), U('Telluride S', 'Ebony Black', 46465, 3), U('Telluride EX', 'Black Jade Green', 47080, 4)];
const SOLD_LOG = [{ stock: 'K0001', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-09T09:35', store: '6190' }];
const INC = [{ model: 'Telluride', year: '2027', line: 'Telluride — $750 Owner Loyalty Bonus (current Kia owners)', expires: '2027-01-04' },
  { model: 'Telluride', year: '2027', line: 'Telluride — 1.9% APR for 60 months', expires: '2027-01-04' }];
const LEAD = (x) => Object.assign({ autoLeadId: 'TEST023A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Kia Telluride LX', condition: 'New',
  stockNum: 'K0001', vin: '', _pdStatus: 'A', _pdUnitStock: 'K0001', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Facebook', convState: 'first-touch', leadAgeDays: 0,
  hasOutbound: true, hasCustomerReply: false, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345', lastInboundMsg: '',
  relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1 }, history: MARK, conversationBrief: MARK, context: '', outboundSends: [BOT] }, x || {});
// the shapes the hold reads, by the gate's own name for each
const FOLLOW = (x) => LEAD(Object.assign({ convState: 'active-follow-up', leadAgeDays: 3, relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 4, lastInboundAgeDays: 3 } }, x || {}));
const LIVE = (msg) => FOLLOW({ hasCustomerReply: true, lastInboundMsg: msg, outboundSends: [BOT, HUMAN_OLD],
  conversationBrief: MARK + CUST(msg, '12/13/2026 10:00 AM'), history: MARK + CUST(msg, '12/13/2026 10:00 AM'), relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 4, lastInboundAgeDays: 0 } });
const SHAPES = {
  'first touch, only the assistant has written (lead 3129550094)': [LEAD(), true],
  'first touch, they asked "any specials on the Telluride LX?"': [LEAD({ hasCustomerReply: true, lastInboundMsg: 'Any specials on the Telluride LX?' }), false],
  'first touch, three outreaches on this lead from a person': [LEAD({ outboundSends: [BOT, HUMAN_NEW], relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 3 } }), false],
  'a follow-up they have not answered': [FOLLOW({ outboundSends: [BOT, HUMAN_NEW] }), false],
  'a follow-up where only the assistant has written': [FOLLOW(), true],
  'their latest message is waiting on us': [LIVE('Ok what else do you have?'), true],
};
const SIG = '\nAgent\nCommunity Kia Baytown\n(555) 010-0100';
const PASS1 = 'Test, the 2027 Kia Telluride LX you asked about has sold. We do have a 2027 Kia Telluride LX in Panthera Metal. Would you like to come see that one instead?' + SIG;
const EMAIL = 'Subject: A Telluride LX alternative\n\nHi Test,\n\nThanks for reaching out on Facebook about the 2027 Kia Telluride LX. The one you asked about has sold, but we do have a 2027 Kia Telluride LX in Panthera Metal.\n\nWould you like to come see that one instead?\n\nAgent Name\nCommunity Kia Baytown';
const AFTER = 'Test, the 2027 Kia Telluride LX you asked about has sold. Thanks for reaching out on Facebook. We do have a 2027 Kia Telluride LX in Panthera Metal. Would you like to come see that one instead?' + SIG;
const BEFORE = 'Test, thanks for reaching out on Facebook. The 2027 Kia Telluride LX you asked about has sold, but we do have a 2027 Kia Telluride LX in Panthera Metal. Would you like to come see that one instead?' + SIG;
const UNDERSTAND = 'Test, the 2027 Kia Telluride LX you asked about has sold. Thank you for understanding. We do have a 2027 Kia Telluride LX in Panthera Metal. Would you like to come see that one instead?' + SIG;

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  vm.runInContext('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => vm.runInContext(e, sb);
  sb.__KIA = KIA; sb.__SOLD = SOLD_LOG; sb.__INC = INC;
  run('_lpSoldFeeds.sold = { units: globalThis.__SOLD }; _lpSoldFeeds.deal = { units: [] };'
    + '_lpValueFactCache["6190"] = { invRaw: { units: globalThis.__KIA, generated: new Date().toISOString() }, vf: { store: "Community Kia Baytown", incentives: globalThis.__INC }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; _lpApplySoldFilter("6190");');
  const quiet = (fn) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return fn(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const built = (d) => { const logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {};
    try { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = ""; window._lpGrabStartedAt = 0;'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
      const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') })));
      return { p, logs }; } finally { sb.console.log = ol; sb.console.warn = ow; } };

  console.log(' 1. the hold, read once (new helper), against the STORE INCENTIVE gate\'s own code:');
  // The gate, lifted from populateFromData: from the first-touch test to the end of the customer-waiting test.
  const a0 = src.indexOf("    var _incFirstTouch = (_incState === 'first-touch');"), a1 = src.indexOf('    // (v9.7.241) Used-VOI gate', a0);
  const gate = a0 > 0 && a1 > a0 ? run('(function (d, _incState) {\n' + src.slice(a0, a1) + '\nreturn [_incFirstTouch, _incFirstTouchReason];\n})') : null;
  const helper = (() => { try { return run('_lpIncentiveFirstTouchHold'); } catch (e) { return null; } })();
  check('the gate\'s code was found and lifts cleanly', () => typeof gate, 'function');
  Object.keys(SHAPES).forEach((k) => {
    const [d, held] = SHAPES[k];
    check(k + ': ' + (held ? 'held' : 'not held') + ', the same answer as the gate', () => {
      const g = quiet(() => gate(d, d.convState)), h = quiet(() => helper(d, d.convState));
      return [g[0], h.hold, h.reason === (g[1] || (g[0] ? 'first_touch' : null))];
    }, [held, held, true]);
  });
  check('a rate question while they wait on us counts as asking when the caller says so (opts.asked), as the pivot does', () =>
    [helper(LIVE('Is 1.9 financing available on the LX?'), 'active-follow-up').hold, helper(LIVE('Is 1.9 financing available on the LX?'), 'active-follow-up', { asked: true }).hold], [true, false]);

  console.log(' 2. the sold pivot, lead 3129550094 shape and the other cases:');
  const live = built(LEAD());
  check('lead 3129550094: no incentive on the pivot; the other LX named first, with no price', () =>
    [/SOLD → INCENTIVE PIVOT/.test(live.p), /Owner Loyalty Bonus/.test(live.p),
     /PIVOT TO THESE[^\n]*?2027 Kia Telluride LX \(Panthera Metal\); 2027 Kia Telluride S \(Ebony Black\); 2027 Kia Telluride EX \(Black Jade Green\)$/m.test(live.p)], [false, false, true]);
  check('the log says why, beside the general gate\'s own line', () =>
    [live.logs.some(l => /^\[LP SOLD PIVOT DIAG\] incentive pairing suppressed — first touch, and the customer has not asked about price, payment or deals \(the store incentive hold\); using generic no-price pivot$/.test(l)),
     live.logs.some(l => /^\[LP SOLD PIVOT DIAG\] leading with incentive/.test(l)), live.logs.some(l => /^\[LP INCENTIVE DIAG\] suppressed — first-touch, no customer-asked override matched/.test(l))], [true, false, true]);
  const ai = built(FOLLOW());
  check('a follow-up where only the assistant has written: held, and logged as the first human touch', () =>
    [/SOLD → INCENTIVE PIVOT/.test(ai.p), /PIVOT TO THESE/.test(ai.p), ai.logs.some(l => /incentive pairing suppressed — every prior outbound on this lead is from the automated assistant/.test(l))], [false, true, true]);
  const wait = built(LIVE('Ok what else do you have?'));
  check('their latest message is waiting on us: held, and logged', () =>
    [/SOLD → INCENTIVE PIVOT/.test(wait.p), /PIVOT TO THESE/.test(wait.p), wait.logs.some(l => /incentive pairing suppressed — the customer's latest message is waiting on us/.test(l))], [false, true, true]);
  const asked = built(LEAD({ hasCustomerReply: true, lastInboundMsg: 'Any specials on the Telluride LX?' }));
  check('control: they asked about specials -- the pivot leads with the offer, as before', () =>
    [/SOLD → INCENTIVE PIVOT[^\n]*2027 Kia Telluride LX \(Panthera Metal\)[^\n]*Owner Loyalty Bonus/.test(asked.p), asked.logs.some(l => /^\[LP SOLD PIVOT DIAG\] leading with incentive on "2027 Kia Telluride LX \(Panthera Metal\)"/.test(l))], [true, true]);
  const fu = built(FOLLOW({ outboundSends: [BOT, HUMAN_NEW] }));
  check('control: a follow-up they have not answered -- the pivot leads with the offer, as before', () => /SOLD → INCENTIVE PIVOT/.test(fu.p), true);
  const rate = built(LIVE('Is 1.9 financing available on the LX?'));
  check('control: a rate question while they wait on us is asking (v9.7.794) -- the pivot leads with the offer', () => /SOLD → INCENTIVE PIVOT/.test(rate.p), true);

  console.log(' 3. the text rewrite:');
  const rw = quiet(() => String(run('_lpBuildSmsRefinePrompt')(PASS1, EMAIL, LEAD())));
  check('the rewrite is told the order: name, the warm line, the sale, the alternative; never thanks after the sale', () =>
    /━━━ THE VEHICLE THEY ASKED ABOUT HAS SOLD ━━━\nThe email tells them it sold\. The text tells them too, plainly, before it names any other vehicle -- never a promise about another car ahead of the news\. In this order: their first name, then the warm line if the text keeps one \(thanks for reaching out, what they did\), then that it sold, then the other one the way the first draft offers it\. Never thank them after telling them it sold\./.test(rw), true);
  const refine = async (p1, reply) => { const logs = []; sb.__reply = reply; sb.__d = FOLLOW({ outboundSends: [BOT, HUMAN_NEW] });
    run('window._leadProResolvedSigner = { firstName: "Agent", phone: "(555) 010-0100" }; window._leadProResolvedContext = { storeName: "Community Kia Baytown" };'
      + 'window._lpRegenChipKey = ""; window._lpNoApptLeadId = ""; window._lpActiveProhibitions = [];'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function () { var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = (...a) => logs.push(a.join(' '));
    let out; try { out = await run('_lpRefineSms(' + JSON.stringify(p1) + ', ' + JSON.stringify(EMAIL) + ', globalThis.__d)'); } catch (e) { out = 'THREW ' + e.message; }
    sb.console.log = ol;
    return [out === null ? null : (typeof out === 'string' ? 'shipped' : out), logs.some(l => /kept the first pass — the rewrite thanked them \("Thanks for reaching out"\) after telling them it sold; the thank-you goes before the news/.test(l))]; };
  await acheck('lead 3129550094: "...has sold. Thanks for reaching out on Facebook." -> the first pass ships, logged', () => refine(PASS1, AFTER), [null, true]);
  await acheck('control: the thank-you ahead of the news ships', () => refine(PASS1, BEFORE), ['shipped', false]);
  await acheck('control: "Thank you for understanding." after the news is not the warm line, and ships', () => refine(PASS1, UNDERSTAND), ['shipped', false]);
  await acheck('control: a first pass that already thanked them after the news -> the rewrite\'s same order ships', () => refine(AFTER, AFTER), ['shipped', false]);
  const TY = (() => { try { return run('_lpThanksAfterSold'); } catch (e) { return () => 'MISSING'; } })();
  check('(new helper) a thank-you after the sale, found; before it, or none, or not the warm line: nothing', () =>
    [TY(AFTER), TY(BEFORE), TY(UNDERSTAND), TY('Test, the LX is here. Thanks for reaching out!'), TY('Test, it has sold. Glad you reached out, though.'), TY('Test, the LX is no longer available. We appreciate your interest.')],
    ['Thanks for reaching out', '', '', '', 'Glad you reached out', 'appreciate your interest']);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
