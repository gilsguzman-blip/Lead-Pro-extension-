#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('buying-band-932.test.js');
// (v9.7.932) THE PRICE BAND IN BUYING SIGNALS IS NOT THE CUSTOMER'S BUDGET. Toyota Baytown lead 3132356770, 12/17 (on 931): the Key
// Information panel's Buying Signals row read "Not Shopping. Interests: New, 40K TO 60K." -- the CRM's own estimate, dated 10/07 --
// and the customer never mentioned money. Both drafts offered options "in your $40,000-$60,000 range", under rules that said never
// to quote the row or reveal it. Now the band comes out before the model sees the row or the field; the rest of the interests still
// arrive. On AI Buying Signal leads the matrix had also been reading the band as the model they wanted. Builds every prompt through
// the shipped populateFromData and panel payload, and executes _lpNoPriceBand and classifyScenario. Placeholder data only.
//
// Usage: node tests/buying-band-932.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: buying-band-932.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const ENR0 = { key: 'CustomerEnrichment', label: 'Customer Intelligence', date: '', blurb: 'Lifestyle insights to help understand your customer.' };
const ENR = { key: 'CustomerEnrichment', label: 'Customer Intelligence', date: '', blurb: 'Outdoor enthusiast; likely household of four.' };
const ROW_1217 = 'Not Shopping. Interests: New, 40K TO 60K.';
const BS = (blurb) => ({ key: 'BuyingSignals', label: 'Buying Signals', date: '10/07/2026', blurb });
const MARK = '[12/17/2026 1:20 PM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const LEAD = (x) => Object.assign({ autoLeadId: 'TEST001A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '',
  condition: '', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Gubagoo Virtual Retailing', convState: 'first-touch', leadAgeDays: 0,
  hasOutbound: false, hasCustomerReply: false, totalNoteCount: 3, phone: '(555) 010-0199', email: 'test@example.com', relationshipSignals: { unansweredQuestions: [] },
  outboundSends: [], history: MARK, conversationBrief: 'CONVERSATION TRANSCRIPT (newest first):\n---\n' + MARK + '---' }, x || {});
const AIBS = (x) => LEAD(Object.assign({ leadSource: 'AI Buying Signals - Previously Sold Customer', dealerId: '24399', store: 'Test Honda' }, x || {}));
const BAND = /40K|60K|40,000|60,000/i;

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  const src = fs.readFileSync(f, 'utf8');
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const logs = [];
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  for (const id of ['6189', '6190', '6191', '24399']) run('_lpValueFactCache')[id] = { inv: { units: [] }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true };
  const viaPanel = (lsd) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); run('lastScrapedData = null;'); sb.__L = lsd; run('lastScrapedData = globalThis.__L;');
    sb.populateFromData(lsd); const pl = panelPayload(src, sb, { lsd: lsd, context: run('leadContext') }); return { pl: pl, p: sb.__lp.buildUserPrompt(pl) }; });
  const nb = run('typeof _lpNoPriceBand === "function" ? _lpNoPriceBand : function (s) { return s; }');

  console.log(' 1. the band comes out of the interests; the rest stays:');
  check('the 12/17 row: "Not Shopping. Interests: New, 40K TO 60K." -> "Not Shopping. Interests: New."', () => nb(ROW_1217), 'Not Shopping. Interests: New.');
  check('other shapes: a longer list, a band alone, a band first, "Under 20K", "$40,000 - $60,000", "60K+", "20K AND UNDER"', () => [
    nb('Actively Shopping. Interests: Kia, Suv, Seltos, New, 30K TO 40K.'), nb('Not Shopping. Interests: 40K TO 60K.'), nb('Browsing. Interests: 40K TO 60K, Tacoma.'),
    nb('Browsing. Interests: Under 20K, Used.'), nb('Browsing. Interests: $40,000 - $60,000, SUV.'), nb('Browsing. Interests: New, 60K+.'), nb('Browsing. Interests: Used, 20K AND UNDER.')],
    ['Actively Shopping. Interests: Kia, Suv, Seltos, New.', 'Not Shopping.', 'Browsing. Interests: Tacoma.', 'Browsing. Interests: Used.', 'Browsing. Interests: SUV.',
     'Browsing. Interests: New.', 'Browsing. Interests: Used.']);
  check('control: model names with numbers are not bands ("Silverado 1500", "F-150", "4Runner", "2024", "RAV4")', () =>
    ['Browsing. Interests: Expedition, Silverado 1500, New.', 'Browsing. Interests: F-150, 2024, RAV4.', 'Actively Shopping. Interests: Tacoma, 4Runner.'].map(t => nb(t) === t), [true, true, true]);

  console.log(' 2. lead 3132356770\'s shape: the row and the field both carry the band:');
  logs.length = 0;
  const r = viaPanel(LEAD({ keyInfo: [ENR0, BS(ROW_1217)], buyingSignals: ROW_1217 }));
  check('no 40K / 60K anywhere in the prompt', () => BAND.test(r.p), false);
  check('control: the rest still arrives -- the panel line and BUYING SIGNAL DATA both read "Not Shopping. Interests: New."', () =>
    [/- Buying signals: "Not Shopping\. Interests: New\."/.test(r.p), /BUYING SIGNAL DATA: Not Shopping\. Interests: New\. —/.test(r.p)], [true, true]);
  check('the panel hands the prompt the interests without the band', () => r.pl.buyingSignals, 'Not Shopping. Interests: New.');
  // A later frame can merge the field back onto the scrape after the panel was filled (buyingSignals is one of the lead-state
  // fields the merge carries), so the payload cleans it on its own too.
  check('...even when the field came back after the panel was filled', () =>
    quiet(() => panelPayload(src, sb, { lsd: LEAD({ keyInfo: [BS(ROW_1217)], buyingSignals: ROW_1217 }), context: '' })).buyingSignals, 'Not Shopping. Interests: New.');
  check('[LP BUYING SIGNAL DIAG] says what was left out', () => logs.some(l => /\[LP BUYING SIGNAL DIAG\] price band left out -- the customer never gave us that budget: field "Not Shopping\. Interests: New, 40K TO 60K\." -> "Not Shopping\. Interests: New\."/.test(l)), true);
  check('a row the scrape did not copy into the field fills it without the band (the v9.7.807 fill-in)', () => {
    const d = LEAD({ keyInfo: [BS(ROW_1217)], buyingSignals: '' }); const x = viaPanel(d); return [d.buyingSignals, BAND.test(x.p)]; }, ['Not Shopping. Interests: New.', false]);

  console.log(' 3. AI Buying Signal leads (no CDP summary): the matrix no longer reads the band as the model:');
  const ai = viaPanel(AIBS({ keyInfo: [BS('Actively Shopping. Interests: New, 40K TO 60K.')], buyingSignals: 'Actively Shopping. Interests: New, 40K TO 60K.' }));
  check('SHOPPING SIGNALS runs and names no band ("interest in: new", not "new 40K TO 60K")', () =>
    [/SHOPPING SIGNALS/.test(ai.p), BAND.test(ai.p), /They have signaled interest in: new\./.test(ai.p)], [true, false, true]);
  const ai2 = viaPanel(AIBS({ keyInfo: [BS('Browsing. Interests: 40K TO 60K, Tacoma.')], buyingSignals: 'Browsing. Interests: 40K TO 60K, Tacoma.' }));
  check('...and with a model behind the band, the model is the one read', () => [BAND.test(ai2.p), /They have signaled interest in: Tacoma\./.test(ai2.p)], [false, true]);
  check('classifyScenario keeps no band in buyingSignalData', () => {
    const sc = quiet(() => run('classifyScenario')({ leadSource: 'AI Buying Signals - Previously Sold Customer', buyingSignals: ROW_1217, context: '' }));
    return sc.buyingSignalData; }, 'Not Shopping. Interests: New.');

  console.log(' 4. controls:');
  const SAID = '[12/17/2026 1:25 PM] Customer: My budget is $40,000 to $60,000 for something new.\n';
  const own = viaPanel(LEAD({ keyInfo: [ENR, BS(ROW_1217)], buyingSignals: ROW_1217, convState: 'active-follow-up', hasOutbound: true, hasCustomerReply: true,
    lastInboundMsg: 'My budget is $40,000 to $60,000 for something new.', history: MARK + SAID,
    conversationBrief: 'CONVERSATION TRANSCRIPT (newest first):\n---\n' + SAID + MARK + '---' }));
  check('a budget the customer wrote themselves still reaches the prompt', () => /My budget is \$40,000 to \$60,000/.test(own.p), true);
  check('another Key Information row is untouched (Customer Intelligence)', () => /Outdoor enthusiast; likely household of four\./.test(own.p), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
