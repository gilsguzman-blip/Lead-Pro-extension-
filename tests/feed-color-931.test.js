#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('feed-color-931.test.js');
// (v9.7.931) A COLOR CODE AND OUR WORD FOR THE DATA REACHED A CUSTOMER. Honda Baytown lead 3120806764, 12/16 (on 929): the text and
// the email both offered a 2026 Pilot Touring AWD "in Radiant Red Metallic II and one in Gv" -- "Gv" is the feed's code for the
// second unit's paint, not a name -- and after the Expand chip the email opened that sentence with "The inventory feed shows two in
// stock". _lpCleanColor dropped only codes with a digit in them ("01l7"), and most readers took the unit's color as it came. Now a
// one- or two-character color is a code, color codes come off once where the inventory arrives, the lead's own color is cleaned the
// same way, and every text, email and voicemail is cleared of "feed". Executes the shipped _lpCleanColor, _lpPrefetchValueFacts
// (fetch stubbed), buildUserPrompt, populateFromData and _lpAmericanSpelling. Placeholder inventory and customer data only.
//
// Usage: node tests/feed-color-931.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: feed-color-931.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
async function check(name, fn, want) {
  let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const settle = (ms) => new Promise(r => setTimeout(r, ms || 25));

const U = (stock, trim, color, price) => ({ stock, vin: 'TESTVIN' + stock, vehicle: '2026 Honda Pilot ' + trim, year: 2026, make: 'Honda',
  model: 'Pilot ' + trim, condition: 'new', certified: false, class: 'SUV', body: '4D Sport Utility', color, odometer: 5, daysOnLot: 10, price });
// The 12/16 shape: two Touring AWD units, one named, one carrying the feed's code; plus a digit code, a two-letter code and a name.
const INV = { store: 'Honda Baytown', count: 5, generated: '2026-12-16', units: [
  U('T0001', 'Touring AWD', 'Radiant Red Metallic II', 52890), U('T0002', 'Touring AWD', 'Gv', 52990),
  U('T0003', 'EX-L', '01l7', 45426), U('T0004', 'EX-L', 'UD', 45126), U('T0005', 'Elite', 'Black', 51578)] };
const LEAD = (x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2026 Honda Pilot Touring AWD', condition: 'New',
  stockNum: '', vin: '', dealerId: '6191', store: 'Community Honda Baytown', leadSource: 'Honda Website -', convState: 'first-touch', leadAgeDays: 0,
  hasOutbound: false, hasCustomerReply: false, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', lastInboundMsg: '',
  relationshipSignals: { unansweredQuestions: [] }, context: '[12/16/2026 10:40 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n' }, x || {});
// The 12/16 email body after Expand, with the customer's name and our phone replaced.
const EMAIL_1216 = 'Subject: Two Pilot Touring AWD colors\n\nTest,\n\nI can help narrow down the 2026 Pilot Touring AWD you asked about. '
  + 'The inventory feed shows two in stock: one in Radiant Red Metallic II and one in Platinum White Pearl, both AWD.\n\nWhich color would you prefer?\n\nAgent Name';

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const logs = []; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {};
  const fn = (n) => vm.runInContext('typeof ' + n + ' === "function" ? ' + n + ' : null', sb);

  console.log(' 1. a one- or two-character color is a code:');
  const cc = fn('_lpCleanColor');
  await check('"Gv", "UD", "G" and "7" are codes and come back empty', () => ['Gv', 'UD', 'G', '7', ' Gv '].map(c => cc(c)), ['', '', '', '', '']);
  await check('...as the digit codes already did ("01l7", "040")', () => ['01l7', '040'].map(c => cc(c)), ['', '']);
  await check('control: real names stay, three-letter ones included ("Red", "Tan", "Black", "Radiant Red Metallic II")', () =>
    ['Red', 'Tan', 'Black', 'Radiant Red Metallic II'].map(c => cc(c)), ['Red', 'Tan', 'Black', 'Radiant Red Metallic II']);

  console.log(' 2. color codes come off where the inventory arrives, for every reader:');
  const urls = [];
  sb.__fetch = (u) => { urls.push(String(u)); const a = /dealer=6191/.test(u) ? { ok: true, version: 'i1', inventory: JSON.parse(JSON.stringify(INV)) }
    : /dealer=(soldlog|deallog)/.test(u) ? { ok: true, inventory: null } : { ok: true, valuefact: null };
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(a) }); };
  vm.runInContext('fetch = function (u, o) { return globalThis.__fetch(u, o); }; window._leadProWorkerBase = "https://p.test"; _lpValueFactCache = {};'
    + ' if (typeof _lpSoldFeeds !== "undefined") _lpSoldFeeds = { sold: null, deal: null, soldVer: "", dealVer: "", fetchedAt: 0, inflight: null };', sb);
  vm.runInContext('_lpPrefetchValueFacts', sb)('6191', 0); await settle(40);
  const colors = () => (((vm.runInContext('_lpValueFactCache["6191"]', sb) || {}).inv || {}).units || []).map(u => u.color);
  await check('the inventory loaded (control: the stub answered)', () => urls.some(u => /\/inventory\?dealer=6191/.test(u)) && colors().length, 5);
  await check('"Gv", "01l7" and "UD" are blank; the names are untouched', () => colors(), ['Radiant Red Metallic II', '', '', '', 'Black']);
  await check('[LP COLOR CODE DIAG] names the count and the codes', () =>
    logs.some(l => /\[LP COLOR CODE DIAG\] dealer 6191: 3 unit color\(s\) were codes, not names, and are left blank \(Gv, 01l7, UD\)/.test(l)), true);

  console.log(' 3. the prompt for the 12/16 lead\'s shape names no code:');
  vm.runInContext('activeFlags = new Set(); window._lpGrabStartedAt = 0;', sb);
  const fresh = vm.runInContext('_lpValueFactCache["6191"]', sb); fresh.fetchedAt = Date.now() - 5000; fresh.invSettledAt = Date.now() - 1000;
  const p = sb.__lp.buildUserPrompt(LEAD());
  const block = (p.match(/INVENTORY: [^\n]*(?:\n- [^\n]*)*/) || [''])[0];
  await check('WHAT WE HAVE fires for the Touring and lists the named unit (control)', () =>
    [/WHAT WE HAVE IN THE 2026 PILOT/.test(block), /Radiant Red Metallic II/.test(block)], [true, true]);
  await check('"Gv" appears nowhere in the prompt; neither do "01l7" or "UD" as a color', () =>
    [/\bGv\b/.test(p), /01l7/.test(p), /\(UD\)|in UD\b/.test(p)], [false, false, false]);

  console.log(' 4. the lead\'s own color is cleaned the same way:');
  const pfd = (d) => { vm.runInContext('activeFlags = new Set(); leadContext = "";', sb); sb.__L = d; vm.runInContext('lastScrapedData = globalThis.__L;', sb);
    try { sb.populateFromData(d); } catch (e) {} return d; };
  await check('a lead whose color is "Gv" has no color, and the diag says so', () => {
    logs.length = 0; const d = pfd(LEAD({ color: 'Gv' }));
    return [d.color, logs.some(l => /\[LP COLOR CODE DIAG\] the lead's color "Gv" is a code, not a name -- left out/.test(l))]; }, ['', true]);
  await check('control: a named color stays', () => pfd(LEAD({ color: 'Radiant Red Metallic II' })).color, 'Radiant Red Metallic II');

  console.log(' 5. "feed" is never said to the customer (every text, email and voicemail passes the spelling pass):');
  const us = fn('_lpAmericanSpelling');
  await check('the 12/16 email: "The inventory feed shows two in stock" -> "We have two in stock"', () => {
    const o = us(EMAIL_1216); return [/feed/i.test(o), /\. We have two in stock: one in Radiant Red Metallic II/.test(o)]; }, [false, true]);
  await check('"According to our inventory feed, we have two" -> "We have two"; a trailing "according to ..." goes', () =>
    [us('According to our inventory feed, we have two in stock.'), us('We have two in stock, according to our inventory feed.')],
    ['We have two in stock.', 'We have two in stock.']);
  await check('"our inventory feed" / "today\'s live inventory feed" -> "our inventory"; "Our inventory feed lists a" -> "We have a"', () =>
    [us('It isn\'t showing in today\'s live inventory feed yet.'), us('Our inventory feed lists a 2026 Pilot Elite.'), us('The feed shows three of them.')],
    ['It isn\'t showing in our inventory yet.', 'We have a 2026 Pilot Elite.', 'Our inventory shows three of them.']);
  await check('[LP FEED WORD DIAG] logs the rewrite', () => { logs.length = 0; us('The inventory feed shows two.'); return logs.some(l => /\[LP FEED WORD DIAG\] 1 "feed" phrase/.test(l)); }, true);
  await check('controls: their Facebook feed, a news feed and "feedback" are left alone', () =>
    ['I saw your Facebook feed post about the Pilot.', 'It came up in your news feed?', 'Thanks for the feedback on the Pilot.'].map(t => us(t) === t), [true, true, true]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
