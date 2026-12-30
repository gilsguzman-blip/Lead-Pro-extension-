#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('fullpath-offer-921.test.js');
// (v9.7.921) THEY CLICKED OUR OFFER; THEY DID NOT ASK. Toyota Baytown lead 3129444234 (12/13, Fullpath) converted on our "2026 Toyota
// bZ Woodland 0% APR for 72 months" page and wrote nothing. The draft opened "the 2026 Toyota bZ Woodland you asked about isn't in
// stock today, but we do have other options", put "Great choice" third and left the 0% APR out. Owner, 12/13: "There is a Woodland
// BZ in stock ... Customer clicks on presented offer. They didn't inquire on it ... I think the Great choice line should come earlier
// in the message and then the remaining text." Four causes, four fixes:
//   (1) the feed lists that unit as "bZ Woodland Base": "Base" beside another trim word is filler, so Woodland matches Woodland Base;
//   (2) a rate with no "$" ("0% APR for 72 months") is an offer, quoted on approved credit;
//   (3) with nothing asked (_lpFpOwn), the first reach-out opens on the warm line, then the offer, then what we have, then the times;
//       the inventory and Fullpath lines never say they asked;
//   (4) the text rewrite is told the model is in stock (no one unit promised) instead of "THE CAR IS NOT CONFIRMED HERE".
// Executes _lpTrimNorm, _lpFullpath, _lpFpOwn, populateFromData, buildUserPrompt, _lpBuildSmsRefinePrompt and _lpRewriteNewFacts.
// Placeholder data only.
//
// Usage: node tests/fullpath-offer-921.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: fullpath-offer-921.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const NOW = CT(2026, 12, 13, 9, 50);
const E = (clock, tag, title, body) => '[12/13/2026 ' + clock + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = '[12/13/2026 9:40 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const APR_NOTE = 'By: System CONVERTED ON: Nurture Landing Page 2026 Toyota bZ Woodland 0% APR for 72 months Lead Details: Click here to view complete lead information ( dashboard.example.com%2fleads... ) Page converted on: Toyota Dealer Near Houston | Toyota Dealer in Baytown ( www.example.com%2f%3futm_... )';
const ASK_NOTE = 'By: System CONVERTED ON: Nurture Landing Page 2026 Toyota bZ Woodland 0% APR for 72 months Customer message: Is this one still available? Lead Details: Click here to view complete lead information ( dashboard.example.com%2fleads... )';
const USD_NOTE = 'By: System CONVERTED ON: Nurture Landing Page 2026 Kia Sorento Hybrid Lease for $409/mo for 24 months, $3,999 due at signing Lead Details: Click here to view complete lead information ( dashboard.example.com%2fleads... )';
const LEAD = (x) => Object.assign({ autoLeadId: 'TEST021A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2026 Toyota bZ Woodland',
  condition: 'New', stockNum: '', vin: '', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'FullPath', convState: 'first-touch', leadAgeDays: 0,
  hasOutbound: false, hasCustomerReply: false, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345',
  relationshipSignals: { unansweredQuestions: [] }, fullpathConversion: APR_NOTE, serviceVehicle: '2017 HONDA ACCORD', history: MARK, conversationBrief: MARK,
  context: '', outboundSends: [] }, x || {});
const U = (model, color, interior, n) => ({ vehicle: '2026 Toyota ' + model, year: 2026, make: 'Toyota', model, color, interior, condition: 'new', drive: 'AWD',
  stock: 'T000' + n, stockNum: 'T000' + n, vin: 'JTTEST0000000000' + n, price: 40000 + n, daysOnLot: 10 + n });
const WOODLAND = U('bZ Woodland Base', 'Steel', 'Stone Brown', 1);
const XLES = [U('bZ XLE Plus', 'Heavy Metal', 'Black', 2), U('bZ XLE Plus', 'Midnight Black Metallic', 'Black', 3)];
const OURS = (body) => E('9:45 AM', 'AGENT', 'Outbound Text Message', body);
const EMAIL = 'Hi Test,\n\nGreat choice on the 2026 bZ Woodland. On approved credit, it is 0% APR for 72 months, and we have one here in Steel.\n\nAgent Name';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  vm.runInContext('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => vm.runInContext(e, sb);
  const fn = (name) => { try { return run(name); } catch (e) { return null; } };
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const setInv = (units) => { sb.__U = units; run('_lpValueFactCache["6189"] = { inv: { units: globalThis.__U, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; _lpValueFactCache["6190"] = { inv: { units: [] }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true };'); };
  // the prompt as the panel builds it; the scrape is left as lastScrapedData for the rewrite
  const prompt = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = ""; window._lpGrabStartedAt = 0;'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); });
  const rewrite = (d) => quiet(() => String(run('_lpBuildSmsRefinePrompt')('Test, great choice on the 2026 bZ Woodland.', EMAIL, d)));
  const inv = (p) => (p.match(/INVENTORY: [^\n]*(?:\n- [^\n]*)*/) || [''])[0];
  const reach = (p) => (p.match(/FIRST REACH-OUT — [A-Z ,]+:[^\n]*(?:\n(?:\d\.|-|\()[^\n]*)*/) || [''])[0];

  console.log(' 1. the feed\'s "Base" beside another trim word:');
  const tn = fn('_lpTrimNorm');
  check('"Woodland Base" is Woodland; "Si Base" is Si; "Base" alone stays Base; "XLE Plus" is untouched', () =>
    [tn('Woodland Base'), tn('Woodland'), tn('Si Base'), tn('Base'), tn('XLE Plus')], ['woodland', 'woodland', 'si', 'base', 'plus|xle']);

  console.log(' 2. a rate with no dollar figure is an offer:');
  const fp = fn('_lpFullpath');
  check('lead 3129444234 shape: "2026 Toyota bZ Woodland 0% APR for 72 months" is an offer, its rate "0% APR for 72 months"', () => {
    const r = fp(LEAD()); return r && [r.kind, r.offer, r.apr, r.key]; },
    ['offer', '2026 Toyota bZ Woodland 0% APR for 72 months', '0% APR for 72 months', '0%APR']);
  check('already put to them only when our message carried that rate -- not "10% APR", not "2.0% APR"', () =>
    ['on approved credit it is 0% APR for 72 months.', 'rates as low as 10% APR are out there.', 'rates from 2.0% APR this month.'].map(b =>
      fp(LEAD({ history: OURS('Test, ' + b) + MARK })).presented), [true, false, false]);
  check('control: a dollar offer is still keyed by its figure, with no rate', () => { const r = fp(LEAD({ vehicle: '2026 Kia Sorento Hybrid EX', dealerId: '6190', fullpathConversion: USD_NOTE }));
    return r && [r.kind, r.key, r.apr || null]; }, ['offer', '$409', null]);

  console.log(' 3. they acted on our marketing and asked nothing (new helper):');
  const own = fn('_lpFpOwn');
  check('no message of their own: _lpFpOwn holds; a message in the conversion, or a text from them since, and it does not', () =>
    [!!own(LEAD()), !!own(LEAD({ fullpathConversion: ASK_NOTE })), !!own(LEAD({ history: E('9:48 AM', 'CUSTOMER', 'Inbound Text Message', 'Is the Woodland still there?') + MARK }))],
    [true, false, false]);

  console.log(' 4. the prompt, lead 3129444234 shape (one Woodland in the feed as "bZ Woodland Base", two XLE Plus):');
  setInv([WOODLAND].concat(XLES));
  const p = prompt(LEAD()), b = inv(p), r1 = reach(p);
  check('INVENTORY: the Woodland is IN STOCK, in Steel; "they acted on our marketing", never "they asked about"', () =>
    [/They acted on our marketing for the 2026 bZ Woodland \(they did not ask a question\)\./.test(b), /- The 2026 bZ Woodland: IN STOCK -- 2026 bZ Woodland Base \(Steel/.test(b),
     /NONE in stock/.test(b), /They asked about/.test(b), /This is what we have for it: say it plainly, after the opening line about the car and what they opened\./.test(p)],
    [true, true, false, false, true]);
  check('the offer goes up front, right after the opening line, quoted as "On approved credit, it is 0% APR for 72 months"', () =>
    [/^- The offer they opened on our website: "2026 Toyota bZ Woodland 0% APR for 72 months"\. Put it up front in the SMS, the email and the voicemail, right after the opening line about the car\./m.test(p),
     /e\.g\. "On approved credit, it is 0% APR for 72 months" in the offer's own numbers/.test(p), /Lead with it in the SMS/.test(p)], [true, true, false]);
  check('FIRST REACH-OUT: they did not ask; 1 the warm line ("great choice on the 2026 Toyota bZ Woodland"), 2 the offer, 3 what we have, 4 the invitation, 5 the times', () => {
    const at = ['1. Open with one warm line that shows you read their lead: great choice on the 2026 Toyota bZ Woodland. It comes first, right after their name.',
      '2. Then the offer they opened, quoted as WHAT THEY RESPONDED TO says.', '3. Then what we have for them', '4. A warm invitation', '5. Two specific appointment times'].map(s => r1.indexOf(s));
    return [/They did not write to us or ask anything: they acted on our own marketing/.test(r1), at.every(i => i >= 0), at.every((i, k) => !k || i > at[k - 1]), /Answer anything they asked first/.test(r1)]; },
    [true, true, true, false]);
  check('...never "you asked about" or "your inquiry"; a hold on the visit wins over step 5', () =>
    [/^- Never "you asked about", "the car you asked about", "your inquiry" or "your request": they did not ask\. Name the car or the offer\./m.test(r1), /it wins over step 5: keep steps 1 to 4/.test(r1)], [true, true]);
  check('WHAT THEY RESPONDED TO: "Name the car or the offer. They did not ask about it or send an inquiry", not "or say they asked about it"', () =>
    [/Name the car or the offer\. They did not ask about it or send an inquiry: never "you asked about", "your inquiry" or "your request"\./.test(p), /or say they asked about it/.test(p)], [true, false]);

  console.log(' 5. the text rewrite:');
  const rw = rewrite(fn('lastScrapedData'));
  check('the rewrite is told the model is in stock -- keep "we have one", promise no one unit -- not "THE CAR IS NOT CONFIRMED HERE"', () =>
    [/━━━ THE MODEL THEY NAMED IS IN STOCK ━━━\nOur live inventory has one 2026 Toyota bZ Woodland in stock\. Keep the first draft's sentence that we have one, with the color it names\. Never say a particular one is ready for a test drive, held or set aside for them\./.test(rw),
     /THE CAR IS NOT CONFIRMED HERE/.test(rw)], [true, false]);
  check('...and its Fullpath line: they did not ask; the warm line about the car comes first', () =>
    /They did not ask about it: never "you asked about" or "your inquiry"\. The warm line about the car comes first\./.test(rw), true);
  check('control: the fact check still sends the first pass when the rewrite adds "in stock" that neither draft said', () => {
    const nf = fn('_lpRewriteNewFacts'); return nf('Test, great choice on the 2026 bZ Woodland.', 'Test, the 2026 bZ Woodland is in stock.', 'Hi Test,\n\nGreat choice.', fn('lastScrapedData')).some(w => /presence is not confirmed/.test(w)); }, true);

  console.log(' 6. controls:');
  const pa = prompt(LEAD({ fullpathConversion: ASK_NOTE }));
  check('control: they wrote in the conversion -- "They asked about", "or say they asked about it", and the reach-out is not the marketing order', () =>
    [/They asked about the 2026 bZ Woodland/.test(inv(pa)), /or say they asked about it/.test(pa), /They did not write to us or ask anything/.test(reach(pa))], [true, true, false]);
  setInv(XLES);
  const pn = prompt(LEAD()), rn = rewrite(fn('lastScrapedData'));
  check('control: no Woodland in the feed -- "NONE in stock today", and the rewrite is told the car is not confirmed', () =>
    [/- The 2026 bZ Woodland: NONE in stock today\./.test(inv(pn)), /THE CAR IS NOT CONFIRMED HERE/.test(rn), /THE MODEL THEY NAMED IS IN STOCK/.test(rn)], [true, true, false]);
  setInv([WOODLAND].concat(XLES));
  prompt(LEAD({ vehicle: '2026 Toyota bZ Limited', stockNum: 'T0099', leadSource: 'Toyota.com', fullpathConversion: '' }));
  const rs = rewrite(fn('lastScrapedData'));
  check('control: a lead with its own stock number, not in the feed -- the rewrite is told the car is not confirmed', () =>
    [/THE CAR IS NOT CONFIRMED HERE/.test(rs), /THE MODEL THEY NAMED IS IN STOCK/.test(rs)], [true, false]);
  const pu = prompt(LEAD({ vehicle: '2026 Kia Sorento Hybrid EX', dealerId: '6190', store: 'Community Kia Baytown', fullpathConversion: USD_NOTE }));
  check('control: a dollar offer keeps its own example, "On approved credit, it is $409/mo ..."', () => /e\.g\. "On approved credit, it is \$409\/mo \.\.\." in the offer's own numbers/.test(pu), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
